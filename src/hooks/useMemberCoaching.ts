import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useMutation } from '@tanstack/react-query';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  SupportedTimezone,
  TrainerAssignmentDoc,
  TrainerFeedbackDoc,
  TrainerProgramDoc,
  TrainerProgressNoteDoc,
  TrainingAppointmentDoc,
} from '../types/fitness';
import { createNotification } from '../services/notificationService';
import { formatTurkishDate } from '../utils/membershipHelpers';
import { useFirestoreCollectionQuery } from './useFirestoreSubscriptionQuery';

export interface MemberRequestAppointmentInput {
  appointmentDate: string;
  appointmentTime: string;
  timezone?: SupportedTimezone;
  durationMin: number;
  focusArea: string;
  notes?: string;
}

export function useMemberCoaching(user: User) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const { data: assignments, isLoading: loading } =
    useFirestoreCollectionQuery<TrainerAssignmentDoc>({
      queryKey: ['memberCoachingAssignment', user.uid],
      firestorePath: 'trainerAssignments',
      buildQuery: () =>
        query(
          collection(db, 'trainerAssignments'),
          where('memberId', '==', user.uid)
        ),
      mapSnapshot: (snapshot) => {
        const list: TrainerAssignmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainerAssignmentDoc, 'id'>),
          });
        });
        return list;
      },
    });

  const assignment = useMemo(
    () => assignments.find((item) => item.status === 'aktif') || assignments[0] || null,
    [assignments]
  );

  const { data: programs } = useFirestoreCollectionQuery<TrainerProgramDoc>({
    queryKey: ['memberCoachingPrograms', user.uid],
    firestorePath: 'trainerPrograms',
    buildQuery: () =>
      query(
        collection(db, 'trainerPrograms'),
        where('memberId', '==', user.uid)
      ),
    mapSnapshot: (snapshot) => {
      const list: TrainerProgramDoc[] = [];
      snapshot.forEach((docSnap) => {
        const item = {
          id: docSnap.id,
          ...(docSnap.data() as Omit<TrainerProgramDoc, 'id'>),
        };
        if (item.status !== 'taslak') {
          list.push(item);
        }
      });
      list.sort(
        (a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0)
      );
      return list;
    },
  });

  const { data: feedbacks } = useFirestoreCollectionQuery<TrainerFeedbackDoc>({
    queryKey: ['memberCoachingFeedbacks', user.uid],
    firestorePath: 'trainerFeedback',
    buildQuery: () =>
      query(
        collection(db, 'trainerFeedback'),
        where('memberId', '==', user.uid)
      ),
    mapSnapshot: (snapshot) => {
      const list: TrainerFeedbackDoc[] = [];
      snapshot.forEach((docSnap) => {
        list.push({
          id: docSnap.id,
          ...(docSnap.data() as Omit<TrainerFeedbackDoc, 'id'>),
        });
      });
      list.sort(
        (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
      );
      return list;
    },
  });

  const { data: appointments } =
    useFirestoreCollectionQuery<TrainingAppointmentDoc>({
      queryKey: ['memberCoachingAppointments', user.uid],
      firestorePath: 'trainingAppointments',
      buildQuery: () =>
        query(
          collection(db, 'trainingAppointments'),
          where('memberId', '==', user.uid)
        ),
      mapSnapshot: (snapshot) => {
        const list: TrainingAppointmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainingAppointmentDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          const da = `${a.appointmentDate || ''} ${a.appointmentTime || ''}`;
          const dbStr = `${b.appointmentDate || ''} ${b.appointmentTime || ''}`;
          return dbStr.localeCompare(da);
        });
        return list;
      },
    });

  const { data: progressNotes } =
    useFirestoreCollectionQuery<TrainerProgressNoteDoc>({
      queryKey: ['memberCoachingProgressNotes', user.uid],
      firestorePath: 'trainerProgressNotes',
      buildQuery: () =>
        query(
          collection(db, 'trainerProgressNotes'),
          where('memberId', '==', user.uid),
          where('visibility', '==', 'shared')
        ),
      mapSnapshot: (snapshot) => {
        const list: TrainerProgressNoteDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainerProgressNoteDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          if (a.noteDate !== b.noteDate) {
            return b.noteDate.localeCompare(a.noteDate);
          }
          return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
        });
        return list;
      },
    });

  const unreadFeedbackCount = useMemo(
    () => feedbacks.filter((f) => !f.memberRead).length,
    [feedbacks]
  );

  const markReadMutation = useMutation({
    mutationFn: async (feedbackId: string) => {
      await updateDoc(doc(db, 'trainerFeedback', feedbackId), {
        memberRead: true,
        updatedAt: serverTimestamp(),
      });
    },
  });

  const requestAptMutation = useMutation({
    mutationFn: async (vars: {
      targetId: string;
      payload: Record<string, unknown>;
    }) => {
      await setDoc(doc(db, 'trainingAppointments', vars.targetId), vars.payload);
    },
  });

  const cancelAptMutation = useMutation({
    mutationFn: async (vars: { appointmentId: string; cancelReason?: string }) => {
      await updateDoc(doc(db, 'trainingAppointments', vars.appointmentId), {
        status: 'iptal edildi',
        cancelReason:
          (vars.cancelReason || '').trim().slice(0, 240) ||
          'Üye tarafından iptal edildi.',
        updatedAt: serverTimestamp(),
      });
    },
  });

  const rescheduleAptMutation = useMutation({
    mutationFn: async (vars: {
      appointmentId: string;
      appointmentDate: string;
      appointmentTime: string;
      timezone: SupportedTimezone;
      rescheduledFrom: string;
    }) => {
      await updateDoc(doc(db, 'trainingAppointments', vars.appointmentId), {
        appointmentDate: vars.appointmentDate,
        appointmentTime: vars.appointmentTime,
        timezone: vars.timezone,
        rescheduledFrom: vars.rescheduledFrom.slice(0, 100),
        status: 'beklemede',
        updatedAt: serverTimestamp(),
      });
    },
  });

  const markFeedbackRead = async (feedbackId: string): Promise<void> => {
    setError('');
    setBusyKey(feedbackId);
    try {
      await markReadMutation.mutateAsync(feedbackId);
    } catch (err) {
      setError('Geri bildirim okundu işaretlenemedi.');
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `trainerFeedback/${feedbackId}`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const requestAppointment = async (
    input: MemberRequestAppointmentInput
  ): Promise<boolean> => {
    setError('');
    if (!assignment || assignment.status !== 'aktif') {
      setError(
        'Randevu talebi için aktif bir antrenör atamanız bulunmalıdır.'
      );
      return false;
    }

    const focusArea = input.focusArea.trim().slice(0, 120);
    if (focusArea.length < 2) {
      setError('Lütfen çalışmak istediğiniz odak alanını belirtin.');
      return false;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.appointmentDate)) {
      setError('Geçerli bir randevu tarihi seçin.');
      return false;
    }
    if (!/^\d{2}:\d{2}$/.test(input.appointmentTime)) {
      setError('Geçerli bir randevu saati seçin.');
      return false;
    }

    const durationMin = Math.min(
      180,
      Math.max(15, Math.round(Number(input.durationMin) || 60))
    );
    const notes = (input.notes || '').trim().slice(0, 400);
    const targetId = `tapt_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const memberName = (
      user.displayName ||
      assignment.memberName ||
      user.email?.split('@')[0] ||
      'Üye'
    ).slice(0, 100);

    setBusyKey(targetId);
    try {
      const payload: Record<string, unknown> = {
        memberId: user.uid,
        memberName,
        trainerId: assignment.trainerId,
        trainerName: assignment.trainerName,
        appointmentDate: input.appointmentDate,
        appointmentTime: input.appointmentTime,
        timezone: input.timezone || 'Europe/Istanbul',
        durationMin,
        focusArea,
        status: 'beklemede',
        requestedBy: 'uye',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (notes) {
        payload.notes = notes;
      }

      await requestAptMutation.mutateAsync({ targetId, payload });

      void createNotification({
        recipientUserId: assignment.trainerId,
        senderId: user.uid,
        senderName: memberName,
        type: 'appointment_status',
        title: 'Yeni Birebir Randevu Talebi',
        message: `${memberName} · ${formatTurkishDate(input.appointmentDate)} ${input.appointmentTime} (${focusArea}) için randevu talep etti.`,
        actionView: 'trainer-panel',
        relatedId: targetId,
      });

      return true;
    } catch (err) {
      setError('Randevu talebi gönderilirken bir hata oluştu.');
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `trainingAppointments/${targetId}`
      );
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const cancelAppointment = async (
    appointmentId: string,
    cancelReason: string = ''
  ): Promise<void> => {
    setError('');
    setBusyKey(appointmentId);
    const targetApt = appointments.find((a) => a.id === appointmentId);
    try {
      await cancelAptMutation.mutateAsync({ appointmentId, cancelReason });

      if (targetApt) {
        const memberName = (
          user.displayName ||
          targetApt.memberName ||
          user.email?.split('@')[0] ||
          'Üye'
        ).slice(0, 100);
        void createNotification({
          recipientUserId: targetApt.trainerId,
          senderId: user.uid,
          senderName: memberName,
          type: 'appointment_status',
          title: 'Üye Randevuyu İptal Etti',
          message: `${memberName}, ${formatTurkishDate(targetApt.appointmentDate)} ${targetApt.appointmentTime} (${targetApt.focusArea}) randevusunu iptal etti.`,
          actionView: 'trainer-panel',
          relatedId: appointmentId,
        });
      }
    } catch (err) {
      setError('Randevu iptal edilirken bir hata oluştu.');
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `trainingAppointments/${appointmentId}`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const rescheduleAppointment = async (
    appointmentId: string,
    next: {
      appointmentDate: string;
      appointmentTime: string;
      timezone: SupportedTimezone;
    }
  ): Promise<boolean> => {
    setError('');
    setBusyKey(appointmentId);
    const targetApt = appointments.find((a) => a.id === appointmentId);
    try {
      const prevLabel = targetApt
        ? `${targetApt.appointmentDate} ${targetApt.appointmentTime}`
        : '';
      await rescheduleAptMutation.mutateAsync({
        appointmentId,
        appointmentDate: next.appointmentDate,
        appointmentTime: next.appointmentTime,
        timezone: next.timezone,
        rescheduledFrom: prevLabel,
      });

      if (targetApt) {
        const memberName = (
          user.displayName ||
          targetApt.memberName ||
          user.email?.split('@')[0] ||
          'Üye'
        ).slice(0, 100);
        void createNotification({
          recipientUserId: targetApt.trainerId,
          senderId: user.uid,
          senderName: memberName,
          type: 'appointment_status',
          title: 'Üye Randevu Erteleme Talebi Gönderdi',
          message: `${memberName} · yeni talep: ${formatTurkishDate(next.appointmentDate)} ${next.appointmentTime} (${targetApt.focusArea}).`,
          actionView: 'trainer-panel',
          relatedId: appointmentId,
        });
      }
      return true;
    } catch (err) {
      setError('Randevu ertelenirken bir hata oluştu.');
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `trainingAppointments/${appointmentId}`
      );
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  return {
    assignment,
    programs,
    feedbacks,
    progressNotes,
    appointments,
    unreadFeedbackCount,
    loading,
    busyKey,
    error,
    markFeedbackRead,
    requestAppointment,
    cancelAppointment,
    rescheduleAppointment,
  };
}
