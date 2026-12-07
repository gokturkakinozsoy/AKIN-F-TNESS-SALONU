import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  doc,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { recordAdminAuditLog } from '../../services/adminAuditService';
import {
  formatAppointmentDisplayLabel,
  releaseAppointmentSlot,
  reserveAppointmentSlot,
} from '../../services/appointmentCalendarService';
import { dispatchExternalAppointmentNotification } from '../../services/appointmentNotificationService';
import { createNotification } from '../../services/notificationService';
import type {
  AdminAppointmentDoc,
  SupportedTimezone,
} from '../../types/fitness';
import { useFirestoreCollectionQuery } from '../useFirestoreSubscriptionQuery';

export function useAdminAppointments(user: User, resolvedAdminName: string) {
  const [busyAppointmentPath, setBusyAppointmentPath] = useState<string | null>(
    null
  );
  const [appointmentNotificationBanner, setAppointmentNotificationBanner] =
    useState('');
  const [busyBulkAppointmentsAction, setBusyBulkAppointmentsAction] = useState<
    string | null
  >(null);

  const { data: memberAppointments, isLoading: memberLoading } =
    useFirestoreCollectionQuery<AdminAppointmentDoc>({
      queryKey: ['adminMemberAppointments', user.uid],
      firestorePath: 'appointments',
      buildQuery: () => query(collectionGroup(db, 'appointments'), limit(100)),
      mapSnapshot: (snapshot) => {
        const list: AdminAppointmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<
            AdminAppointmentDoc,
            'id' | 'docPath' | 'sourceType'
          >;
          list.push({
            id: docSnap.id,
            docPath: docSnap.ref.path,
            sourceType: 'member',
            ...data,
          });
        });
        return list;
      },
    });

  const { data: guestAppointments, isLoading: guestLoading } =
    useFirestoreCollectionQuery<AdminAppointmentDoc>({
      queryKey: ['adminGuestAppointments', user.uid],
      firestorePath: 'publicAppointments',
      buildQuery: () => query(collection(db, 'publicAppointments'), limit(100)),
      mapSnapshot: (snapshot) => {
        const list: AdminAppointmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<
            AdminAppointmentDoc,
            'id' | 'docPath' | 'sourceType'
          >;
          list.push({
            id: docSnap.id,
            docPath: docSnap.ref.path,
            sourceType: 'guest',
            ...data,
          });
        });
        return list;
      },
    });

  const appointmentsLoading = memberLoading && guestLoading;

  const allAppointments = useMemo(() => {
    return [...memberAppointments, ...guestAppointments].sort((a, b) => {
      const aPending = a.status === 'onay bekliyor' ? 0 : 1;
      const bPending = b.status === 'onay bekliyor' ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      const aSec = a.createdAt?.seconds ?? 0;
      const bSec = b.createdAt?.seconds ?? 0;
      return bSec - aSec;
    });
  }, [memberAppointments, guestAppointments]);

  const pendingAppointmentsCount = useMemo(
    () => allAppointments.filter((a) => a.status === 'onay bekliyor').length,
    [allAppointments]
  );

  const handleAppointmentDecision = async (
    apt: AdminAppointmentDoc,
    newStatus: 'yayında' | 'reddedildi'
  ) => {
    setBusyAppointmentPath(apt.docPath);
    setAppointmentNotificationBanner('');
    try {
      await updateDoc(doc(db, apt.docPath), {
        status: newStatus,
        reviewedBy: resolvedAdminName,
        reviewedAt: serverTimestamp(),
      });

      if (newStatus === 'reddedildi' && apt.slotId) {
        void releaseAppointmentSlot(apt.slotId);
      }

      if (apt.sourceType === 'member' && apt.userId) {
        void createNotification({
          recipientUserId: apt.userId,
          senderId: user.uid,
          senderName: resolvedAdminName,
          type: 'appointment_status',
          title:
            newStatus === 'yayında'
              ? 'Ön Kayıt / Salon Turu Randevun Onaylandı'
              : 'Ön Kayıt Randevu Talebin Reddedildi',
          message:
            newStatus === 'yayında'
              ? `${apt.preferredTime} zaman aralığındaki salon ziyareti randevun ${resolvedAdminName} tarafından onaylandı.`
              : `${apt.preferredTime} randevu talebin için uygunluk sağlanamadı; yeni bir saat seçerek tekrar başvurabilirsin.`,
          actionView: 'profile',
          relatedId: apt.id,
        });
      }

      if (apt.email || apt.phone || (apt.sourceType === 'member' && apt.userId)) {
        const dispatchRes = await dispatchExternalAppointmentNotification({
          recipientUserId: apt.sourceType === 'member' ? apt.userId || '' : '',
          recipientName: apt.fullName,
          recipientEmail: apt.email || '',
          recipientPhone: apt.phone || '',
          eventType: newStatus === 'yayında' ? 'approved' : 'rejected',
          appointmentDate: apt.appointmentDate || '',
          appointmentTime: apt.appointmentSlot || apt.preferredTime,
          timezone: apt.timezone || 'Europe/Istanbul',
          notes: '',
          senderName: resolvedAdminName,
        });
        setAppointmentNotificationBanner(
          `${apt.fullName}: ${dispatchRes.summaryText}`
        );
      }

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType:
          newStatus === 'yayında'
            ? 'appointment_approve'
            : 'appointment_reject',
        targetType: 'appointment',
        targetId: apt.id,
        targetTitle: apt.fullName,
        summary:
          newStatus === 'yayında'
            ? `${apt.fullName} randevusu onaylandı (${apt.preferredTime}).`
            : `${apt.fullName} randevusu reddedildi (${apt.preferredTime}).`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, apt.docPath);
    } finally {
      setBusyAppointmentPath(null);
    }
  };

  const handleRescheduleAdminAppointment = async (
    apt: AdminAppointmentDoc,
    next: {
      appointmentDate: string;
      appointmentSlot: string;
      timezone: SupportedTimezone;
    }
  ): Promise<boolean> => {
    setBusyAppointmentPath(apt.docPath);
    setAppointmentNotificationBanner('');
    try {
      const newSlotId = await reserveAppointmentSlot({
        slotType: 'tour',
        date: next.appointmentDate,
        time: next.appointmentSlot,
      });
      if (apt.slotId && apt.slotId !== newSlotId) {
        await releaseAppointmentSlot(apt.slotId);
      }
      const nextLabel = formatAppointmentDisplayLabel(
        next.appointmentDate,
        next.appointmentSlot,
        next.timezone
      ).slice(0, 100);

      await updateDoc(doc(db, apt.docPath), {
        appointmentDate: next.appointmentDate,
        appointmentSlot: next.appointmentSlot,
        timezone: next.timezone,
        preferredTime: nextLabel,
        slotId: newSlotId,
        rescheduledFrom: (apt.preferredTime || '').slice(0, 100),
        status: 'yayında',
        reviewedBy: resolvedAdminName,
        reviewedAt: serverTimestamp(),
      });

      if (apt.sourceType === 'member' && apt.userId) {
        void createNotification({
          recipientUserId: apt.userId,
          senderId: user.uid,
          senderName: resolvedAdminName,
          type: 'appointment_status',
          title: 'Salon Turu Randevun Güncellendi',
          message: `Randevun ${nextLabel} zamanına ertelendi ve ${resolvedAdminName} tarafından onaylandı.`,
          actionView: 'profile',
          relatedId: apt.id,
        });
      }

      if (apt.email || apt.phone || (apt.sourceType === 'member' && apt.userId)) {
        const dispatchRes = await dispatchExternalAppointmentNotification({
          recipientUserId: apt.sourceType === 'member' ? apt.userId || '' : '',
          recipientName: apt.fullName,
          recipientEmail: apt.email || '',
          recipientPhone: apt.phone || '',
          eventType: 'rescheduled',
          appointmentDate: next.appointmentDate,
          appointmentTime: next.appointmentSlot,
          timezone: next.timezone,
          notes: '',
          senderName: resolvedAdminName,
        });
        setAppointmentNotificationBanner(
          `${apt.fullName} (ertelendi): ${dispatchRes.summaryText}`
        );
      }
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'appointment_reschedule',
        targetType: 'appointment',
        targetId: apt.id,
        targetTitle: apt.fullName,
        summary: `${apt.fullName} randevusu ${nextLabel} zamanına ertelendi.`,
      });
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.includes('kontenjan')) {
        setAppointmentNotificationBanner(error.message);
        return false;
      }
      handleFirestoreError(error, OperationType.UPDATE, apt.docPath);
      return false;
    } finally {
      setBusyAppointmentPath(null);
    }
  };

  const handleBulkAppointmentDecision = async (
    appointmentsToProcess: AdminAppointmentDoc[],
    decision: 'yayında' | 'reddedildi'
  ): Promise<number> => {
    if (appointmentsToProcess.length === 0) return 0;
    setBusyBulkAppointmentsAction(`bulk_apt_${decision}`);
    try {
      const chunkSize = 250;
      for (let i = 0; i < appointmentsToProcess.length; i += chunkSize) {
        const chunk = appointmentsToProcess.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const apt of chunk) {
          batch.update(doc(db, apt.docPath), {
            status: decision,
            reviewedBy: resolvedAdminName,
            reviewedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      for (const apt of appointmentsToProcess) {
        if (decision === 'reddedildi' && apt.slotId) {
          void releaseAppointmentSlot(apt.slotId);
        }
        if (apt.sourceType === 'member' && apt.userId) {
          void createNotification({
            recipientUserId: apt.userId,
            senderId: user.uid,
            senderName: resolvedAdminName,
            type: 'appointment_status',
            title:
              decision === 'yayında'
                ? 'Ön Kayıt / Salon Turu Randevun Onaylandı'
                : 'Ön Kayıt Randevu Talebin Reddedildi',
            message:
              decision === 'yayında'
                ? `${apt.preferredTime} zaman aralığındaki salon ziyareti randevun ${resolvedAdminName} tarafından onaylandı.`
                : `${apt.preferredTime} randevu talebin için uygunluk sağlanamadı; yeni bir saat seçerek tekrar başvurabilirsin.`,
            actionView: 'profile',
            relatedId: apt.id,
          });
        }
      }

      setAppointmentNotificationBanner(
        `${appointmentsToProcess.length} randevu talebi toplu olarak ${
          decision === 'yayında' ? 'onaylandı' : 'reddedildi'
        }.`
      );

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'bulk_appointment_decision',
        targetType: 'appointment',
        targetId: `batch_${appointmentsToProcess.length}`,
        targetTitle: `${appointmentsToProcess.length} Randevu Talebi`,
        itemCount: appointmentsToProcess.length,
        summary: `${appointmentsToProcess.length} ön kayıt / salon turu başvurusu toplu olarak ${
          decision === 'yayında' ? 'onaylandı' : 'reddedildi'
        }.`,
      });

      return appointmentsToProcess.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'appointments/bulk');
      return 0;
    } finally {
      setBusyBulkAppointmentsAction(null);
    }
  };

  return {
    appointmentsLoading,
    allAppointments,
    pendingAppointmentsCount,
    busyAppointmentPath,
    appointmentNotificationBanner,
    busyBulkAppointmentsAction,
    handleAppointmentDecision,
    handleBulkAppointmentDecision,
    handleRescheduleAdminAppointment,
  };
}
