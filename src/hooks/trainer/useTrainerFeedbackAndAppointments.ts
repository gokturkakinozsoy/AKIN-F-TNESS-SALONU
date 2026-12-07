import { useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { dispatchExternalAppointmentNotification } from '../../services/appointmentNotificationService';
import { createNotification } from '../../services/notificationService';
import type {
  SupportedTimezone,
  TrainerAssignmentDoc,
  TrainerFeedbackDoc,
  TrainingAppointmentDoc,
  TrainingAppointmentStatus,
} from '../../types/fitness';
import { formatTurkishDate } from '../../utils/membershipHelpers';
import { getTodayDateString } from '../useWorkoutLogs';
import { useFirestoreCollectionQuery } from '../useFirestoreSubscriptionQuery';
import type {
  SaveTrainerFeedbackInput,
  SaveTrainingAppointmentInput,
} from './types';

interface UseTrainerFeedbackAndAppointmentsOptions {
  user: User;
  isAdmin: boolean;
  resolvedTrainerName: string;
  assignments: TrainerAssignmentDoc[];
  setBusyKey: (key: string | null) => void;
  setActionError: (err: string) => void;
}

export function useTrainerFeedbackAndAppointments({
  user,
  isAdmin,
  resolvedTrainerName,
  assignments,
  setBusyKey,
  setActionError,
}: UseTrainerFeedbackAndAppointmentsOptions) {
  const { data: feedbacks, isLoading: feedbacksLoading } =
    useFirestoreCollectionQuery<TrainerFeedbackDoc>({
      queryKey: ['trainerFeedbacks', user.uid, isAdmin],
      firestorePath: 'trainerFeedback',
      buildQuery: () =>
        isAdmin
          ? query(collection(db, 'trainerFeedback'), limit(150))
          : query(
              collection(db, 'trainerFeedback'),
              where('trainerId', '==', user.uid)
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

  const { data: appointments, isLoading: appointmentsLoading } =
    useFirestoreCollectionQuery<TrainingAppointmentDoc>({
      queryKey: ['trainerAppointments', user.uid, isAdmin],
      firestorePath: 'trainingAppointments',
      buildQuery: () =>
        isAdmin
          ? query(collection(db, 'trainingAppointments'), limit(150))
          : query(
              collection(db, 'trainingAppointments'),
              where('trainerId', '==', user.uid)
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

  const saveFeedback = async (
    input: SaveTrainerFeedbackInput
  ): Promise<boolean> => {
    setActionError('');
    const message = input.message.trim().slice(0, 800);
    if (message.length < 5) {
      setActionError('Geri bildirim mesajı en az 5 karakter olmalıdır.');
      return false;
    }

    const relatedDate = /^\d{4}-\d{2}-\d{2}$/.test(input.relatedDate)
      ? input.relatedDate
      : getTodayDateString();

    const isUpdate = Boolean(input.feedbackId);
    const targetId =
      input.feedbackId ||
      `tfb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const docPath = `trainerFeedback/${targetId}`;
    setBusyKey(targetId);

    try {
      if (isUpdate) {
        await updateDoc(doc(db, 'trainerFeedback', targetId), {
          topic: input.topic,
          rating: input.rating,
          message,
          relatedDate,
          updatedAt: serverTimestamp(),
        });
      } else {
        const assignment = assignments.find((a) => a.memberId === input.memberId);
        const ownerTrainerId = isAdmin
          ? assignment?.trainerId || user.uid
          : user.uid;
        const ownerTrainerName = isAdmin
          ? assignment?.trainerName || resolvedTrainerName
          : resolvedTrainerName;

        await setDoc(doc(db, 'trainerFeedback', targetId), {
          memberId: input.memberId,
          memberName: input.memberName.trim().slice(0, 100),
          trainerId: ownerTrainerId,
          trainerName: ownerTrainerName,
          topic: input.topic,
          rating: input.rating,
          message,
          relatedDate,
          memberRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        void createNotification({
          recipientUserId: input.memberId,
          senderId: user.uid,
          senderName: ownerTrainerName,
          type: 'program_approved',
          title: `Antrenör Değerlendirmesi: ${input.topic}`,
          message: `${ownerTrainerName} (${input.rating}): ${message.slice(0, 160)}`,
          actionView: 'my-workouts',
          relatedId: targetId,
        });
      }
      return true;
    } catch (err) {
      console.error('Save feedback error:', err);
      setActionError('Geri bildirim gönderilirken bir hata oluştu.');
      handleFirestoreError(
        err,
        isUpdate ? OperationType.UPDATE : OperationType.CREATE,
        docPath
      );
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const deleteFeedback = async (feedbackId: string): Promise<void> => {
    setActionError('');
    setBusyKey(feedbackId);
    try {
      await deleteDoc(doc(db, 'trainerFeedback', feedbackId));
    } catch (err) {
      setActionError('Geri bildirim silinirken bir hata oluştu.');
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `trainerFeedback/${feedbackId}`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const createAppointment = async (
    input: SaveTrainingAppointmentInput
  ): Promise<boolean> => {
    setActionError('');
    const focusArea = input.focusArea.trim().slice(0, 120);
    if (focusArea.length < 2) {
      setActionError('Antrenman odak alanı en az 2 karakter olmalıdır.');
      return false;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.appointmentDate)) {
      setActionError('Lütfen geçerli bir randevu tarihi seçin.');
      return false;
    }
    if (!/^\d{2}:\d{2}$/.test(input.appointmentTime)) {
      setActionError('Lütfen geçerli bir randevu saati seçin.');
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
    const docPath = `trainingAppointments/${targetId}`;
    setBusyKey(targetId);

    try {
      const assignment = assignments.find((a) => a.memberId === input.memberId);
      const ownerTrainerId = isAdmin
        ? assignment?.trainerId || user.uid
        : user.uid;
      const ownerTrainerName = isAdmin
        ? assignment?.trainerName || resolvedTrainerName
        : resolvedTrainerName;

      const payload: Record<string, unknown> = {
        memberId: input.memberId,
        memberName: input.memberName.trim().slice(0, 100),
        trainerId: ownerTrainerId,
        trainerName: ownerTrainerName,
        appointmentDate: input.appointmentDate,
        appointmentTime: input.appointmentTime,
        timezone: input.timezone || 'Europe/Istanbul',
        durationMin,
        focusArea,
        status: input.status,
        requestedBy: 'antrenor',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (notes) {
        payload.notes = notes;
      }

      await setDoc(doc(db, 'trainingAppointments', targetId), payload);

      void createNotification({
        recipientUserId: input.memberId,
        senderId: user.uid,
        senderName: ownerTrainerName,
        type: 'appointment_status',
        title:
          input.status === 'onaylandı'
            ? 'Antrenman Randevun Onaylandı'
            : 'Yeni Antrenman Randevusu Planlandı',
        message: `${ownerTrainerName} · ${formatTurkishDate(input.appointmentDate)} ${input.appointmentTime} (${focusArea})`,
        actionView: 'my-workouts',
        relatedId: targetId,
      });

      return true;
    } catch (err) {
      console.error('Create appointment error:', err);
      setActionError('Antrenman randevusu oluşturulurken bir hata oluştu.');
      handleFirestoreError(err, OperationType.CREATE, docPath);
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const updateAppointment = async (
    appointmentId: string,
    updates: {
      appointmentDate?: string;
      appointmentTime?: string;
      timezone?: SupportedTimezone;
      durationMin?: number;
      focusArea?: string;
      notes?: string;
      cancelReason?: string;
      rescheduledFrom?: string;
      status: TrainingAppointmentStatus;
    }
  ): Promise<boolean> => {
    setActionError('');
    setBusyKey(appointmentId);
    const docPath = `trainingAppointments/${appointmentId}`;
    const existingApt = appointments.find((a) => a.id === appointmentId);
    try {
      const payload: Record<string, unknown> = {
        status: updates.status,
        updatedAt: serverTimestamp(),
      };
      if (updates.appointmentDate) {
        payload.appointmentDate = updates.appointmentDate;
      }
      if (updates.appointmentTime) {
        payload.appointmentTime = updates.appointmentTime;
      }
      if (updates.timezone) {
        payload.timezone = updates.timezone;
      }
      if (typeof updates.durationMin === 'number') {
        payload.durationMin = Math.min(
          180,
          Math.max(15, Math.round(updates.durationMin))
        );
      }
      if (updates.focusArea !== undefined) {
        payload.focusArea = updates.focusArea.trim().slice(0, 120);
      }
      if (updates.notes !== undefined) {
        payload.notes = updates.notes.trim().slice(0, 400);
      }
      if (updates.cancelReason !== undefined) {
        payload.cancelReason = updates.cancelReason.trim().slice(0, 240);
      }
      if (updates.rescheduledFrom !== undefined) {
        payload.rescheduledFrom = updates.rescheduledFrom.trim().slice(0, 100);
      }

      await updateDoc(doc(db, 'trainingAppointments', appointmentId), payload);

      if (existingApt) {
        const nextDate = updates.appointmentDate || existingApt.appointmentDate;
        const nextTime = updates.appointmentTime || existingApt.appointmentTime;
        const dateLabel = formatTurkishDate(nextDate);
        const focusLabel = updates.focusArea || existingApt.focusArea;
        const titleMap: Record<TrainingAppointmentStatus, string> = {
          onaylandı: 'Antrenman Randevun Onaylandı',
          'iptal edildi': 'Antrenman Randevun İptal Edildi',
          tamamlandı: 'Birebir Antrenman Seansın Tamamlandı',
          beklemede: 'Randevu Bilgilerin Güncellendi',
        };
        void createNotification({
          recipientUserId: existingApt.memberId,
          senderId: user.uid,
          senderName: existingApt.trainerName || resolvedTrainerName,
          type: 'appointment_status',
          title: titleMap[updates.status],
          message: `${existingApt.trainerName || resolvedTrainerName} · ${dateLabel} ${nextTime} (${focusLabel})`,
          actionView: 'my-workouts',
          relatedId: appointmentId,
        });

        if (updates.status === 'onaylandı' || updates.status === 'iptal edildi') {
          void dispatchExternalAppointmentNotification({
            recipientUserId: existingApt.memberId,
            recipientName: existingApt.memberName,
            recipientEmail: '',
            recipientPhone: '',
            eventType: updates.rescheduledFrom
              ? 'rescheduled'
              : updates.status === 'onaylandı'
              ? 'approved'
              : 'cancelled',
            appointmentDate: nextDate,
            appointmentTime: nextTime,
            timezone: updates.timezone || existingApt.timezone || 'Europe/Istanbul',
            notes: updates.cancelReason || focusLabel,
            senderName: existingApt.trainerName || resolvedTrainerName,
          });
        }
      }

      return true;
    } catch (err) {
      console.error('Update appointment error:', err);
      setActionError('Randevu güncellenirken bir hata oluştu.');
      handleFirestoreError(err, OperationType.UPDATE, docPath);
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const deleteAppointment = async (appointmentId: string): Promise<void> => {
    setActionError('');
    setBusyKey(appointmentId);
    try {
      await deleteDoc(doc(db, 'trainingAppointments', appointmentId));
    } catch (err) {
      setActionError('Randevu silinirken bir hata oluştu.');
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `trainingAppointments/${appointmentId}`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const sendMemberReminder = async (
    memberId: string,
    memberName: string,
    daysInactive: number | null
  ): Promise<boolean> => {
    setActionError('');
    setBusyKey(`remind_${memberId}`);
    try {
      const isInactive = daysInactive !== null && daysInactive >= 5;
      await createNotification({
        recipientUserId: memberId,
        senderId: user.uid,
        senderName: resolvedTrainerName,
        type: isInactive ? 'inactivity_reminder' : 'workout_reminder',
        title: isInactive
          ? 'Antrenöründen Salon Hatırlatması'
          : 'Antrenman Günü Hatırlatması',
        message: isInactive
          ? `${resolvedTrainerName}: Merhaba ${memberName}, son kaydının üzerinden ${daysInactive} gün geçti. Programına kaldığın yerden devam etmek için bu hafta bir seans planlayalım.`
          : `${resolvedTrainerName}: Merhaba ${memberName}, bugünkü antrenmanını tamamlamayı ve set/ağırlık kaydını girmeyi unutma.`,
        actionView: 'my-workouts',
      });
      return true;
    } finally {
      setBusyKey(null);
    }
  };

  const pendingAppointmentRequestsCount = useMemo(
    () => appointments.filter((a) => a.status === 'beklemede').length,
    [appointments]
  );

  return {
    feedbacks,
    feedbacksLoading,
    appointments,
    appointmentsLoading,
    pendingAppointmentRequestsCount,
    saveFeedback,
    deleteFeedback,
    createAppointment,
    updateAppointment,
    deleteAppointment,
    sendMemberReminder,
  };
}
