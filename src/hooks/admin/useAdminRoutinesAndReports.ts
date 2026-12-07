import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { recordAdminAuditLog } from '../../services/adminAuditService';
import { createNotification } from '../../services/notificationService';
import type { RoutineReportDoc, SharedRoutineDoc } from '../../types/fitness';
import { useFirestoreCollectionQuery } from '../useFirestoreSubscriptionQuery';

export function useAdminRoutinesAndReports(
  user: User,
  resolvedAdminName: string
) {
  const [rejectionInputs, setRejectionInputs] = useState<
    Record<string, string>
  >({});
  const [rejectionErrors, setRejectionErrors] = useState<
    Record<string, string>
  >({});
  const [previewRoutine, setPreviewRoutine] =
    useState<SharedRoutineDoc | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const [busyBulkRoutinesAction, setBusyBulkRoutinesAction] = useState<
    string | null
  >(null);

  const { data: routines, isLoading: loading } =
    useFirestoreCollectionQuery<SharedRoutineDoc>({
      queryKey: ['adminSharedRoutines', user.uid],
      firestorePath: 'sharedRoutines',
      buildQuery: () => query(collection(db, 'sharedRoutines'), limit(100)),
      mapSnapshot: (snapshot) => {
        const list: SharedRoutineDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<SharedRoutineDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        return list;
      },
    });

  const { data: routineReports, isLoading: reportsLoading } =
    useFirestoreCollectionQuery<RoutineReportDoc>({
      queryKey: ['adminRoutineReports', user.uid],
      firestorePath: 'routineReports',
      buildQuery: () => query(collection(db, 'routineReports'), limit(200)),
      mapSnapshot: (snapshot) => {
        const list: RoutineReportDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<RoutineReportDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          const aOpen = a.status === 'inceleniyor' ? 0 : 1;
          const bOpen = b.status === 'inceleniyor' ? 0 : 1;
          if (aOpen !== bOpen) return aOpen - bOpen;
          return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
        });
        return list;
      },
    });

  const pendingQueue = useMemo(() => {
    return routines
      .filter((r) => r.status === 'onay bekliyor')
      .sort((a, b) => {
        const aSec = a.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER;
        const bSec = b.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER;
        return aSec - bSec;
      });
  }, [routines]);

  const reviewedHistory = useMemo(() => {
    return routines
      .filter((r) => r.status === 'yayında' || r.status === 'reddedildi')
      .sort((a, b) => {
        const aSec = a.reviewedAt?.seconds ?? a.createdAt?.seconds ?? 0;
        const bSec = b.reviewedAt?.seconds ?? b.createdAt?.seconds ?? 0;
        return bSec - aSec;
      });
  }, [routines]);

  const openReportsCount = useMemo(
    () => routineReports.filter((r) => r.status === 'inceleniyor').length,
    [routineReports]
  );

  const handleApprove = async (routine: SharedRoutineDoc) => {
    const docPath = `sharedRoutines/${routine.id}`;
    setBusyId(routine.id);
    setRejectionErrors((prev) => ({ ...prev, [routine.id]: '' }));

    try {
      await updateDoc(doc(db, 'sharedRoutines', routine.id), {
        status: 'yayında',
        reviewedBy: resolvedAdminName,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void createNotification({
        recipientUserId: routine.userId,
        senderId: user.uid,
        senderName: resolvedAdminName,
        type: 'program_approved',
        title: 'Antrenman Programın Onaylandı',
        message: `"${routine.title}" programın ${resolvedAdminName} tarafından onaylanarak Keşfet sayfasında yayınlandı.`,
        actionView: 'my-workouts',
        relatedId: routine.id,
      });

      if (previewRoutine?.id === routine.id) {
        setPreviewRoutine(null);
      }

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'routine_approve',
        targetType: 'routine',
        targetId: routine.id,
        targetTitle: routine.title,
        summary: `"${routine.title}" (${routine.authorName}) programı onaylanıp yayınlandı.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (routine: SharedRoutineDoc) => {
    const rawReason = rejectionInputs[routine.id] || '';
    const trimmedReason = rawReason.trim().slice(0, 400);

    if (!trimmedReason) {
      setRejectionErrors((prev) => ({
        ...prev,
        [routine.id]: 'Reddetmek için lütfen bir ret gerekçesi yazın.',
      }));
      return;
    }

    setRejectionErrors((prev) => ({ ...prev, [routine.id]: '' }));
    const docPath = `sharedRoutines/${routine.id}`;
    setBusyId(routine.id);

    try {
      await updateDoc(doc(db, 'sharedRoutines', routine.id), {
        status: 'reddedildi',
        rejectionReason: trimmedReason,
        reviewedBy: resolvedAdminName,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      void createNotification({
        recipientUserId: routine.userId,
        senderId: user.uid,
        senderName: resolvedAdminName,
        type: 'program_approved',
        title: 'Antrenman Programın İçin Revizyon İstendi',
        message: `"${routine.title}" programın için değerlendirme notu: ${trimmedReason}`,
        actionView: 'my-workouts',
        relatedId: routine.id,
      });

      setRejectionInputs((prev) => ({ ...prev, [routine.id]: '' }));
      if (previewRoutine?.id === routine.id) {
        setPreviewRoutine(null);
      }

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'routine_reject',
        targetType: 'routine',
        targetId: routine.id,
        targetTitle: routine.title,
        summary: `"${routine.title}" reddedildi. Gerekçe: ${trimmedReason}`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    } finally {
      setBusyId(null);
    }
  };

  const handleChangeRejectionInput = (routineId: string, val: string) => {
    setRejectionInputs((prev) => ({ ...prev, [routineId]: val }));
    if (val.trim() && rejectionErrors[routineId]) {
      setRejectionErrors((prev) => ({ ...prev, [routineId]: '' }));
    }
  };

  const handleBulkRoutineDecision = async (
    routinesToProcess: SharedRoutineDoc[],
    decision: 'yayında' | 'reddedildi',
    sharedRejectionReason?: string
  ): Promise<number> => {
    if (routinesToProcess.length === 0) return 0;
    const reasonTrimmed = (sharedRejectionReason || '').trim().slice(0, 400);
    if (decision === 'reddedildi' && !reasonTrimmed) {
      throw new Error('Toplu ret işlemi için ortak bir gerekçe yazmalısınız.');
    }

    setBusyBulkRoutinesAction(
      decision === 'yayında' ? 'bulk_routine_approve' : 'bulk_routine_reject'
    );
    try {
      const chunkSize = 250;
      for (let i = 0; i < routinesToProcess.length; i += chunkSize) {
        const chunk = routinesToProcess.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const r of chunk) {
          const payload: Record<string, unknown> = {
            status: decision,
            reviewedBy: resolvedAdminName,
            reviewedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (decision === 'reddedildi') {
            payload.rejectionReason = reasonTrimmed;
          }
          batch.update(doc(db, 'sharedRoutines', r.id), payload);
        }
        await batch.commit();
      }

      for (const r of routinesToProcess) {
        void createNotification({
          recipientUserId: r.userId,
          senderId: user.uid,
          senderName: resolvedAdminName,
          type: 'program_approved',
          title:
            decision === 'yayında'
              ? 'Antrenman Programın Onaylandı'
              : 'Antrenman Programın İçin Revizyon İstendi',
          message:
            decision === 'yayında'
              ? `"${r.title}" programın ${resolvedAdminName} tarafından onaylanarak Keşfet sayfasında yayınlandı.`
              : `"${r.title}" programın için değerlendirme notu: ${reasonTrimmed}`,
          actionView: 'my-workouts',
          relatedId: r.id,
        });
      }

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType:
          decision === 'yayında' ? 'bulk_routine_approve' : 'bulk_routine_reject',
        targetType: 'routine',
        targetId: `batch_${routinesToProcess.length}`,
        targetTitle: `${routinesToProcess.length} Antrenman Programı`,
        itemCount: routinesToProcess.length,
        summary:
          decision === 'yayında'
            ? `${routinesToProcess.length} bekleyen antrenman programı toplu olarak onaylandı.`
            : `${routinesToProcess.length} program toplu olarak reddedildi (${reasonTrimmed}).`,
      });

      return routinesToProcess.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'sharedRoutines/bulk');
      return 0;
    } finally {
      setBusyBulkRoutinesAction(null);
    }
  };

  const handleResolveRoutineReport = async (
    report: RoutineReportDoc,
    action: 'keep' | 'unpublish' | 'dismiss',
    reviewNote?: string
  ): Promise<void> => {
    setBusyReportId(report.id);
    const trimmedNote = (reviewNote || '').trim().slice(0, 300);
    try {
      const batch = writeBatch(db);

      if (action === 'unpublish') {
        const rejectionMsg =
          trimmedNote ||
          `Topluluk moderasyon incelemesi (${report.reason}) sonucu yayından kaldırıldı.`;
        batch.update(doc(db, 'sharedRoutines', report.routineId), {
          status: 'reddedildi',
          rejectionReason: rejectionMsg.slice(0, 400),
          reviewedBy: resolvedAdminName,
          reviewedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const reportUpdate: Record<string, unknown> = {
        status: action === 'dismiss' ? 'reddedildi' : 'çözüldü',
        resolution:
          action === 'unpublish'
            ? 'yayından_kaldırıldı'
            : action === 'keep'
              ? 'yayında_kaldı'
              : 'yoksayıldı',
        reviewedBy: resolvedAdminName,
        reviewedAt: serverTimestamp(),
      };
      if (trimmedNote) {
        reportUpdate.reviewNote = trimmedNote;
      }

      batch.update(doc(db, 'routineReports', report.id), reportUpdate);
      await batch.commit();

      if (action === 'unpublish' && report.routineAuthorId) {
        void createNotification({
          recipientUserId: report.routineAuthorId,
          senderId: user.uid,
          senderName: resolvedAdminName,
          type: 'program_approved',
          title: 'Programın Moderasyon Sonucu Yayından Kaldırıldı',
          message: `"${report.routineTitle}" programın moderasyon incelemesi (${report.reason}) sonucunda yayından kaldırıldı.`,
          actionView: 'my-workouts',
          relatedId: report.routineId,
        });
      }

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType:
          action === 'unpublish' ? 'report_unpublish' : 'report_resolve',
        targetType: 'report',
        targetId: report.id,
        targetTitle: report.routineTitle,
        summary:
          action === 'unpublish'
            ? `"${report.routineTitle}" raporu incelendi ve program yayından kaldırıldı.`
            : action === 'keep'
              ? `"${report.routineTitle}" raporu incelendi, program yayında bırakıldı.`
              : `"${report.routineTitle}" raporu yoksayıldı.`,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `routineReports/${report.id}`
      );
    } finally {
      setBusyReportId(null);
    }
  };

  const handleBulkResolveReports = async (
    reportsToResolve: RoutineReportDoc[],
    action: 'keep' | 'dismiss',
    reviewNote?: string
  ): Promise<number> => {
    if (reportsToResolve.length === 0) return 0;
    setBusyBulkRoutinesAction(`bulk_report_${action}`);
    const trimmedNote = (reviewNote || '').trim().slice(0, 300);
    try {
      const chunkSize = 250;
      for (let i = 0; i < reportsToResolve.length; i += chunkSize) {
        const chunk = reportsToResolve.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const r of chunk) {
          const updatePayload: Record<string, unknown> = {
            status: action === 'dismiss' ? 'reddedildi' : 'çözüldü',
            resolution: action === 'keep' ? 'yayında_kaldı' : 'yoksayıldı',
            reviewedBy: resolvedAdminName,
            reviewedAt: serverTimestamp(),
          };
          if (trimmedNote) {
            updatePayload.reviewNote = trimmedNote;
          }
          batch.update(doc(db, 'routineReports', r.id), updatePayload);
        }
        await batch.commit();
      }

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'bulk_report_resolve',
        targetType: 'report',
        targetId: `batch_${reportsToResolve.length}`,
        targetTitle: `${reportsToResolve.length} Program Raporu`,
        itemCount: reportsToResolve.length,
        summary: `${reportsToResolve.length} rapor toplu olarak "${
          action === 'keep' ? 'Yayında Tut' : 'Yoksay'
        }" şeklinde sonuçlandırıldı.`,
      });

      return reportsToResolve.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'routineReports/bulk');
      return 0;
    } finally {
      setBusyBulkRoutinesAction(null);
    }
  };

  return {
    routines,
    loading,
    pendingQueue,
    reviewedHistory,
    rejectionInputs,
    rejectionErrors,
    previewRoutine,
    setPreviewRoutine,
    busyId,
    routineReports,
    reportsLoading,
    openReportsCount,
    busyReportId,
    busyBulkRoutinesAction,
    handleApprove,
    handleReject,
    handleChangeRejectionInput,
    handleBulkRoutineDecision,
    handleResolveRoutineReport,
    handleBulkResolveReports,
  };
}
