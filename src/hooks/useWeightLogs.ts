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
import i18n from '../i18n';
import type { WeightLogDoc } from '../types/fitness';
import {
  enqueueOfflineDelete,
  enqueueOfflineWeightCreate,
  getCachedOfflineMutations,
  isLikelyOfflineError,
  subscribeOfflineMutations,
  type OfflineMutationItem,
} from '../utils/offlineMutationQueue';
import { flushUserOfflineMutations } from '../services/offlineSyncService';
import { notifyToast } from '../utils/toast';
import { getTodayDateString } from './useWorkoutLogs';
import { useFirestoreCollectionQuery } from './useFirestoreSubscriptionQuery';

export interface NewWeightLogInput {
  weightKg: number;
  bodyFatPct?: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  recordedDate: string;
  notes?: string;
}

export function useWeightLogs(user: User) {
  const queryKey = ['weightLogs', user.uid] as const;

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [allMutations, setAllMutations] = useState<OfflineMutationItem[]>(() =>
    getCachedOfflineMutations(user.uid)
  );

  const {
    data: remoteWeightLogs,
    isLoading: loading,
    error: subscriptionError,
  } = useFirestoreCollectionQuery<WeightLogDoc>({
    queryKey,
    firestorePath: `users/${user.uid}/weightLogs`,
    silentError: true,
    buildQuery: () =>
      query(
        collection(db, `users/${user.uid}/weightLogs`),
        where('userId', '==', user.uid)
      ),
    mapSnapshot: (snapshot) => {
      const list: WeightLogDoc[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Omit<WeightLogDoc, 'id'>;
        list.push({ id: docSnap.id, ...data });
      });
      list.sort((a, b) => {
        if (a.recordedDate !== b.recordedDate) {
          return b.recordedDate.localeCompare(a.recordedDate);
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
        `users/${user.uid}/weightLogs`
      );
    }
  }, [subscriptionError, user.uid]);

  useEffect(() => {
    return subscribeOfflineMutations(user.uid, setAllMutations);
  }, [user.uid]);

  const weightMutations = useMemo(
    () => allMutations.filter((item) => item.collection === 'weightLogs'),
    [allMutations]
  );

  const flushWeightQueue = useCallback(async (): Promise<number> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
    const result = await flushUserOfflineMutations(user.uid);
    return result.syncedCount;
  }, [user.uid]);

  const weightLogs = useMemo<WeightLogDoc[]>(() => {
    const pendingDeletes = new Set(
      weightMutations
        .filter((m) => m.action === 'delete')
        .map((m) => m.docId)
    );
    const visibleRemote = remoteWeightLogs.filter(
      (l) => !pendingDeletes.has(l.id)
    );
    const remoteIds = new Set(visibleRemote.map((l) => l.id));

    const pendingCreates: WeightLogDoc[] = weightMutations
      .filter(
        (
          item
        ): item is Extract<
          OfflineMutationItem,
          { collection: 'weightLogs'; action: 'create' }
        > =>
          item.collection === 'weightLogs' &&
          item.action === 'create' &&
          !remoteIds.has(item.docId)
      )
      .map((item) => ({
        id: item.docId,
        userId: item.userId,
        weightKg: item.payload.weightKg,
        bodyFatPct: item.payload.bodyFatPct,
        waistCm: item.payload.waistCm,
        chestCm: item.payload.chestCm,
        armCm: item.payload.armCm,
        recordedDate: item.payload.recordedDate,
        notes: item.payload.notes
          ? `${item.payload.notes} (Çevrimdışı kuyrukta)`
          : 'Çevrimdışı kaydedildi',
        createdAt: { seconds: Math.floor(item.queuedAt / 1000) },
      }));

    return [...pendingCreates, ...visibleRemote].sort((a, b) => {
      if (a.recordedDate !== b.recordedDate) {
        return b.recordedDate.localeCompare(a.recordedDate);
      }
      return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
    });
  }, [remoteWeightLogs, weightMutations]);

  const addMutation = useMutation({
    mutationFn: async (vars: {
      logId: string;
      payload: Record<string, unknown>;
    }) => {
      await setDoc(
        doc(db, 'users', user.uid, 'weightLogs', vars.logId),
        vars.payload
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (logId: string) => {
      await deleteDoc(doc(db, 'users', user.uid, 'weightLogs', logId));
    },
  });

  const addWeightLog = async (input: NewWeightLogInput): Promise<boolean> => {
    setError('');
    const weightKg = Number(input.weightKg);
    if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 400) {
      setError('Vücut ağırlığı 20 ile 400 kg arasında olmalıdır.');
      return false;
    }

    const recordedDate = (input.recordedDate || getTodayDateString()).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(recordedDate)) {
      setError('Lütfen geçerli bir ölçüm tarihi seçin.');
      return false;
    }

    const roundedWeight = Math.round(weightKg * 10) / 10;
    let bodyFatPct: number | undefined;
    let waistCm: number | undefined;
    let chestCm: number | undefined;
    let armCm: number | undefined;

    if (input.bodyFatPct !== undefined && Number.isFinite(input.bodyFatPct)) {
      const bf = Number(input.bodyFatPct);
      if (bf < 3 || bf > 65) {
        setError('Vücut yağ oranı %3 ile %65 arasında olmalıdır.');
        return false;
      }
      bodyFatPct = Math.round(bf * 10) / 10;
    }

    if (input.waistCm !== undefined && Number.isFinite(input.waistCm)) {
      const waist = Number(input.waistCm);
      if (waist < 40 || waist > 220) {
        setError('Bel çevresi 40 ile 220 cm arasında olmalıdır.');
        return false;
      }
      waistCm = Math.round(waist * 10) / 10;
    }

    if (input.chestCm !== undefined && Number.isFinite(input.chestCm)) {
      const chest = Number(input.chestCm);
      if (chest < 50 || chest > 220) {
        setError('Göğüs çevresi 50 ile 220 cm arasında olmalıdır.');
        return false;
      }
      chestCm = Math.round(chest * 10) / 10;
    }

    if (input.armCm !== undefined && Number.isFinite(input.armCm)) {
      const arm = Number(input.armCm);
      if (arm < 15 || arm > 80) {
        setError('Kol çevresi 15 ile 80 cm arasında olmalıdır.');
        return false;
      }
      armCm = Math.round(arm * 10) / 10;
    }

    const cleanNotes =
      input.notes && input.notes.trim()
        ? input.notes.trim().slice(0, 200)
        : undefined;

    const logId = `wlog_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

    const queuePayload = {
      weightKg: roundedWeight,
      bodyFatPct,
      waistCm,
      chestCm,
      armCm,
      recordedDate,
      notes: cleanNotes,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineWeightCreate(user.uid, logId, queuePayload);
      notifyToast.info(
        i18n.t('offlineWorkout.weightQueuedToastTitle', {
          defaultValue: 'Kilo ölçümü çevrimdışı kuyruğa alındı',
        }),
        i18n.t('offlineWorkout.weightQueuedToastDesc', {
          defaultValue:
            "İnternet bağlantısı geldiğinde otomatik olarak Firestore'a gönderilecek.",
        })
      );
      return true;
    }

    const docPath = `users/${user.uid}/weightLogs/${logId}`;
    try {
      const payload: Record<string, unknown> = {
        userId: user.uid,
        weightKg: roundedWeight,
        recordedDate,
        createdAt: serverTimestamp(),
      };
      if (bodyFatPct !== undefined) payload.bodyFatPct = bodyFatPct;
      if (waistCm !== undefined) payload.waistCm = waistCm;
      if (chestCm !== undefined) payload.chestCm = chestCm;
      if (armCm !== undefined) payload.armCm = armCm;
      if (cleanNotes) payload.notes = cleanNotes;

      await addMutation.mutateAsync({ logId, payload });
      return true;
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        await enqueueOfflineWeightCreate(user.uid, logId, queuePayload);
        notifyToast.info(
          i18n.t('offlineWorkout.weightQueuedToastTitle', {
            defaultValue: 'Kilo ölçümü çevrimdışı kuyruğa alındı',
          }),
          i18n.t('offlineWorkout.weightQueuedToastDesc', {
            defaultValue:
              "İnternet bağlantısı geldiğinde otomatik olarak Firestore'a gönderilecek.",
          })
        );
        return true;
      }
      console.error('Weight log save error:', err);
      setError('Kilo ölçümü kaydedilirken bir sorun oluştu.');
      handleFirestoreError(err, OperationType.CREATE, docPath);
      return false;
    }
  };

  const deleteWeightLog = async (logId: string) => {
    setError('');
    setDeletingId(logId);

    const hasPendingCreate = weightMutations.some(
      (item) => item.action === 'create' && item.docId === logId
    );
    if (
      hasPendingCreate ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      const res = await enqueueOfflineDelete(user.uid, 'weightLogs', logId);
      setDeletingId(null);
      notifyToast.info(
        res.collapsedLocalCreate
          ? 'Çevrimdışı bekleyen kilo kaydı kaldırıldı.'
          : 'Kilo silme işlemi çevrimdışı kuyruğa alındı.'
      );
      return;
    }

    const docPath = `users/${user.uid}/weightLogs/${logId}`;
    try {
      await deleteMutation.mutateAsync(logId);
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        await enqueueOfflineDelete(user.uid, 'weightLogs', logId);
        notifyToast.info('Kilo silme işlemi çevrimdışı kuyruğa alındı.');
        return;
      }
      console.error('Weight log delete error:', err);
      setError('Kilo kaydı silinirken bir sorun oluştu.');
      handleFirestoreError(err, OperationType.DELETE, docPath);
    } finally {
      setDeletingId(null);
    }
  };

  return {
    weightLogs,
    loading,
    saving: addMutation.isPending,
    deletingId,
    pendingWeightSyncCount: weightMutations.length,
    error,
    addWeightLog,
    deleteWeightLog,
    flushWeightQueue,
  };
}
