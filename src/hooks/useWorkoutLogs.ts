import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useMutation } from '@tanstack/react-query';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  MuscleGroup,
  RoutineCategory,
  WorkoutLogDoc,
} from '../types/fitness';
import {
  enqueueOfflineDelete,
  enqueueOfflineWorkoutCreate,
  getCachedOfflineMutations,
  isLikelyOfflineError,
  subscribeOfflineMutations,
  type OfflineMutationItem,
} from '../utils/offlineMutationQueue';
import { flushUserOfflineMutations } from '../services/offlineSyncService';
import { notifyToast } from '../utils/toast';
import { useFirestoreCollectionQuery } from './useFirestoreSubscriptionQuery';

export interface NewWorkoutLogInput {
  routineId?: string;
  routineTitle: string;
  category: RoutineCategory;
  muscleGroup?: MuscleGroup;
  completedSets: number;
  weightKg: number;
  durationMin: number;
  performedDate: string;
  notes?: string;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWeekStartKey(dateStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return null;
  const dayOfWeek = dt.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  dt.setDate(dt.getDate() + diffToMonday);
  const wy = dt.getFullYear();
  const wm = String(dt.getMonth() + 1).padStart(2, '0');
  const wd = String(dt.getDate()).padStart(2, '0');
  return `${wy}-${wm}-${wd}`;
}

function shiftWeekKey(weekStartKey: string, deltaWeeks: number): string {
  const [y, m, d] = weekStartKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaWeeks * 7);
  const wy = dt.getFullYear();
  const wm = String(dt.getMonth() + 1).padStart(2, '0');
  const wd = String(dt.getDate()).padStart(2, '0');
  return `${wy}-${wm}-${wd}`;
}

export function useWorkoutLogs(user: User) {
  const queryKey = ['workoutLogs', user.uid] as const;

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [allMutations, setAllMutations] = useState<OfflineMutationItem[]>(() =>
    getCachedOfflineMutations(user.uid)
  );

  const {
    data: remoteLogs,
    isLoading: loading,
    error: subscriptionError,
  } = useFirestoreCollectionQuery<WorkoutLogDoc>({
    queryKey,
    firestorePath: `users/${user.uid}/workoutLogs`,
    silentError: true,
    buildQuery: () =>
      query(
        collection(db, `users/${user.uid}/workoutLogs`),
        where('userId', '==', user.uid)
      ),
    mapSnapshot: (snapshot) => {
      const list: WorkoutLogDoc[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Omit<WorkoutLogDoc, 'id'>;
        list.push({ id: docSnap.id, ...data });
      });
      list.sort((a, b) => {
        if (a.performedDate !== b.performedDate) {
          return b.performedDate.localeCompare(a.performedDate);
        }
        return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
      });
      return list;
    },
  });

  useEffect(() => {
    if (subscriptionError && !isLikelyOfflineError(subscriptionError)) {
      handleFirestoreError(
        subscriptionError,
        OperationType.LIST,
        `users/${user.uid}/workoutLogs`
      );
    }
  }, [subscriptionError, user.uid]);

  useEffect(() => {
    return subscribeOfflineMutations(user.uid, setAllMutations);
  }, [user.uid]);

  const workoutMutations = useMemo(
    () => allMutations.filter((item) => item.collection === 'workoutLogs'),
    [allMutations]
  );

  const flushOfflineQueue = useCallback(async (): Promise<number> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
    const result = await flushUserOfflineMutations(user.uid);
    return result.syncedCount;
  }, [user.uid]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (navigator.onLine) {
      void flushOfflineQueue();
    }
    const onOnline = () => {
      void flushOfflineQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushOfflineQueue]);

  const logs = useMemo<WorkoutLogDoc[]>(() => {
    const pendingDeletes = new Set(
      workoutMutations
        .filter((m) => m.action === 'delete')
        .map((m) => m.docId)
    );
    const visibleRemote = remoteLogs.filter((l) => !pendingDeletes.has(l.id));
    const remoteIds = new Set(visibleRemote.map((l) => l.id));

    const pendingCreates: WorkoutLogDoc[] = workoutMutations
      .filter(
        (
          item
        ): item is Extract<
          OfflineMutationItem,
          { collection: 'workoutLogs'; action: 'create' }
        > =>
          item.collection === 'workoutLogs' &&
          item.action === 'create' &&
          !remoteIds.has(item.docId)
      )
      .map((item) => ({
        id: item.docId,
        userId: item.userId,
        routineId: item.payload.routineId,
        routineTitle: item.payload.routineTitle,
        category: item.payload.category,
        muscleGroup: item.payload.muscleGroup,
        completedSets: item.payload.completedSets,
        weightKg: item.payload.weightKg,
        durationMin: item.payload.durationMin,
        performedDate: item.payload.performedDate,
        notes: item.payload.notes
          ? `${item.payload.notes} (Çevrimdışı kuyrukta)`
          : 'Çevrimdışı kaydedildi — bağlantı gelince eşitlenecek',
        createdAt: { seconds: Math.floor(item.queuedAt / 1000) },
      }));

    return [...pendingCreates, ...visibleRemote].sort((a, b) => {
      if (a.performedDate !== b.performedDate) {
        return b.performedDate.localeCompare(a.performedDate);
      }
      return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
    });
  }, [remoteLogs, workoutMutations]);

  const stats = useMemo(() => {
    const todayStr = getTodayDateString();
    const currentWeekKey = getWeekStartKey(todayStr)!;
    const prevWeekKey = shiftWeekKey(currentWeekKey, -1);

    const activeWeeks = new Set<string>();
    let weekSessions = 0;
    let weekSets = 0;
    let weekMinutes = 0;
    let weekMaxWeight = 0;
    let totalSets = 0;
    let totalMinutes = 0;

    for (const log of logs) {
      totalSets += Number(log.completedSets) || 0;
      totalMinutes += Number(log.durationMin) || 0;

      const wk = getWeekStartKey(log.performedDate);
      if (wk) {
        activeWeeks.add(wk);
        if (wk === currentWeekKey) {
          weekSessions += 1;
          weekSets += Number(log.completedSets) || 0;
          weekMinutes += Number(log.durationMin) || 0;
          if ((Number(log.weightKg) || 0) > weekMaxWeight) {
            weekMaxWeight = Number(log.weightKg) || 0;
          }
        }
      }
    }

    let weeklyStreak = 0;
    let cursorWeek = activeWeeks.has(currentWeekKey)
      ? currentWeekKey
      : activeWeeks.has(prevWeekKey)
      ? prevWeekKey
      : null;

    while (cursorWeek && activeWeeks.has(cursorWeek)) {
      weeklyStreak += 1;
      cursorWeek = shiftWeekKey(cursorWeek, -1);
      if (weeklyStreak > 260) break;
    }

    return {
      weeklyStreak,
      isCurrentWeekActive: activeWeeks.has(currentWeekKey),
      weekSessions,
      weekSets,
      weekMinutes,
      weekMaxWeight,
      totalSessions: logs.length,
      totalSets,
      totalMinutes,
    };
  }, [logs]);

  const addMutation = useMutation({
    mutationFn: async (vars: {
      logId: string;
      payload: Record<string, unknown>;
    }) => {
      await setDoc(
        doc(db, 'users', user.uid, 'workoutLogs', vars.logId),
        vars.payload
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (logId: string) => {
      await deleteDoc(doc(db, 'users', user.uid, 'workoutLogs', logId));
    },
  });

  const addWorkoutLog = async (input: NewWorkoutLogInput): Promise<boolean> => {
    setError('');
    const title = input.routineTitle.trim().slice(0, 120);
    if (!title) {
      setError('Lütfen tamamlanan antrenman adını girin.');
      return false;
    }

    const completedSets = Math.round(Number(input.completedSets));
    if (
      !Number.isFinite(completedSets) ||
      completedSets < 1 ||
      completedSets > 100
    ) {
      setError('Tamamlanan set sayısı 1 ile 100 arasında olmalıdır.');
      return false;
    }

    const weightKg = Number(input.weightKg);
    if (!Number.isFinite(weightKg) || weightKg < 0 || weightKg > 1000) {
      setError('Çalışma ağırlığı 0 ile 1000 kg arasında olmalıdır.');
      return false;
    }

    const durationMin = Math.round(Number(input.durationMin));
    if (
      !Number.isFinite(durationMin) ||
      durationMin < 1 ||
      durationMin > 600
    ) {
      setError('Antrenman süresi 1 ile 600 dakika arasında olmalıdır.');
      return false;
    }

    const performedDate = input.performedDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(performedDate)) {
      setError('Lütfen geçerli bir tarih seçin.');
      return false;
    }

    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const roundedWeight = Math.round(weightKg * 10) / 10;
    const cleanNotes = input.notes?.trim().slice(0, 300) || undefined;
    const cleanRoutineId = input.routineId?.trim().slice(0, 128) || undefined;

    const queuePayload = {
      routineId: cleanRoutineId,
      routineTitle: title,
      category: input.category,
      muscleGroup: input.muscleGroup,
      completedSets,
      weightKg: roundedWeight,
      durationMin,
      performedDate,
      notes: cleanNotes,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineWorkoutCreate(user.uid, logId, queuePayload);
      notifyToast.info(
        'Çevrimdışı kayıt alındı',
        'İnternet bağlantısı sağlandığında antrenmanınız otomatik olarak eşitlenecek.'
      );
      return true;
    }

    const docPath = `users/${user.uid}/workoutLogs/${logId}`;
    try {
      const payload: Record<string, unknown> = {
        userId: user.uid,
        routineTitle: title,
        category: input.category,
        completedSets,
        weightKg: roundedWeight,
        durationMin,
        performedDate,
        createdAt: serverTimestamp(),
      };
      if (input.muscleGroup) {
        payload.muscleGroup = input.muscleGroup;
      }
      if (cleanRoutineId) {
        payload.routineId = cleanRoutineId;
      }
      if (cleanNotes) {
        payload.notes = cleanNotes;
      }

      await addMutation.mutateAsync({ logId, payload });
      notifyToast.success('Antrenman ilerleme kaydınız kaydedildi.');
      return true;
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        await enqueueOfflineWorkoutCreate(user.uid, logId, queuePayload);
        notifyToast.info(
          'Bağlantı yok — kayıt yerel kuyruğa alındı',
          'Bağlantı geldiğinde otomatik gönderilecek.'
        );
        return true;
      }
      console.error('Workout log save error:', err);
      setError('Antrenman kaydı eklenirken bir sorun oluştu.');
      handleFirestoreError(err, OperationType.CREATE, docPath);
      return false;
    }
  };

  const deleteWorkoutLog = async (logId: string) => {
    setError('');
    setDeletingId(logId);

    const hasPendingCreate = workoutMutations.some(
      (item) => item.action === 'create' && item.docId === logId
    );

    if (
      hasPendingCreate ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      const res = await enqueueOfflineDelete(user.uid, 'workoutLogs', logId);
      setDeletingId(null);
      notifyToast.info(
        res.collapsedLocalCreate
          ? 'Çevrimdışı bekleyen kayıt kaldırıldı.'
          : 'Silme işlemi çevrimdışı kuyruğa alındı.'
      );
      return;
    }

    const docPath = `users/${user.uid}/workoutLogs/${logId}`;
    try {
      await deleteMutation.mutateAsync(logId);
      notifyToast.info('Antrenman kaydı silindi.');
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        await enqueueOfflineDelete(user.uid, 'workoutLogs', logId);
        notifyToast.info('Silme işlemi çevrimdışı kuyruğa alındı.');
        return;
      }
      console.error('Workout log delete error:', err);
      setError('Kayıt silinirken bir sorun oluştu.');
      handleFirestoreError(err, OperationType.DELETE, docPath);
    } finally {
      setDeletingId(null);
    }
  };

  return {
    logs,
    loading,
    saving: addMutation.isPending,
    deletingId,
    pendingSyncCount: workoutMutations.length,
    error,
    setError,
    stats,
    addWorkoutLog,
    deleteWorkoutLog,
    flushOfflineQueue,
  };
}
