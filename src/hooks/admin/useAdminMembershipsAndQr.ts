import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  limit,
  query,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { recordAdminAuditLog } from '../../services/adminAuditService';
import {
  adminSetMembershipStatus,
  createAidatDuePayment,
  lookupMemberMembershipAndProfile,
  markAidatPaymentPaid,
  purchaseOrRenewMembership,
  recordGymCheckIn,
  recordGymCheckOut,
  saveMembershipPackageConfig,
} from '../../services/membershipService';
import { createNotification } from '../../services/notificationService';
import type {
  CheckInEntryMethod,
  GymCheckInDoc,
  MembershipPackageDoc,
  MembershipPackageId,
  MembershipPaymentDoc,
  MembershipStatus,
  PaymentMethod,
  UserMembershipDoc,
} from '../../types/fitness';
import {
  DEFAULT_MEMBERSHIP_PACKAGES,
  mergeWithDefaultPackages,
  parseMemberQrValue,
} from '../../utils/membershipHelpers';
import { useFirestoreCollectionQuery } from '../useFirestoreSubscriptionQuery';
import type { QrScanOutcome } from '../useAdminPanelData';

export function useAdminMembershipsAndQr(
  user: User,
  resolvedAdminName: string,
  userDisplayNames: Record<string, string>,
  todayDateStr: string
) {
  const [busyMembershipKey, setBusyMembershipKey] = useState<string | null>(
    null
  );

  const { data: adminPackages } =
    useFirestoreCollectionQuery<MembershipPackageDoc>({
      queryKey: ['adminMembershipPackages', user.uid],
      firestorePath: 'membershipPackages',
      initialData: DEFAULT_MEMBERSHIP_PACKAGES,
      buildQuery: () => query(collection(db, 'membershipPackages'), limit(10)),
      mapSnapshot: (snapshot) => {
        const list: MembershipPackageDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as MembershipPackageDoc);
        });
        return mergeWithDefaultPackages(list);
      },
    });

  const { data: adminMemberships, isLoading: membershipsLoading } =
    useFirestoreCollectionQuery<UserMembershipDoc>({
      queryKey: ['adminMemberships', user.uid],
      firestorePath: 'memberships',
      buildQuery: () => query(collectionGroup(db, 'memberships'), limit(200)),
      mapSnapshot: (snapshot) => {
        const list: UserMembershipDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            docPath: docSnap.ref.path,
            ...(docSnap.data() as Omit<UserMembershipDoc, 'id' | 'docPath'>),
          });
        });
        list.sort((a, b) => (b.endDate || '').localeCompare(a.endDate || ''));
        return list;
      },
    });

  const { data: adminPayments } =
    useFirestoreCollectionQuery<MembershipPaymentDoc>({
      queryKey: ['adminPayments', user.uid],
      firestorePath: 'payments',
      buildQuery: () => query(collectionGroup(db, 'payments'), limit(200)),
      mapSnapshot: (snapshot) => {
        const list: MembershipPaymentDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            docPath: docSnap.ref.path,
            ...(docSnap.data() as Omit<MembershipPaymentDoc, 'id' | 'docPath'>),
          });
        });
        list.sort(
          (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
        );
        return list;
      },
    });

  const { data: adminCheckIns, isLoading: checkInsLoading } =
    useFirestoreCollectionQuery<GymCheckInDoc>({
      queryKey: ['adminCheckIns', user.uid],
      firestorePath: 'checkIns',
      buildQuery: () => query(collectionGroup(db, 'checkIns'), limit(200)),
      mapSnapshot: (snapshot) => {
        const list: GymCheckInDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            docPath: docSnap.ref.path,
            ...(docSnap.data() as Omit<GymCheckInDoc, 'id' | 'docPath'>),
          });
        });
        list.sort((a, b) => {
          if (a.checkInDate !== b.checkInDate) {
            return b.checkInDate.localeCompare(a.checkInDate);
          }
          return (b.checkInTime || '').localeCompare(a.checkInTime || '');
        });
        return list;
      },
    });

  const todayCheckInsCount = useMemo(
    () => adminCheckIns.filter((c) => c.checkInDate === todayDateStr).length,
    [adminCheckIns, todayDateStr]
  );

  const handleSavePackage = async (pkg: MembershipPackageDoc) => {
    setBusyMembershipKey(`pkg_${pkg.packageId}`);
    try {
      await saveMembershipPackageConfig(pkg, resolvedAdminName);
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'package_update',
        targetType: 'package',
        targetId: pkg.packageId,
        targetTitle: pkg.name,
        summary: `${pkg.name} paketi güncellendi (${pkg.priceTry} TL / ${pkg.durationMonths} ay).`,
      });
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleSeedAllPackages = async (packagesToSave: MembershipPackageDoc[]) => {
    setBusyMembershipKey('pkg_all');
    try {
      await Promise.all(
        packagesToSave.map((pkg) =>
          saveMembershipPackageConfig(pkg, resolvedAdminName)
        )
      );
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'package_update',
        targetType: 'package',
        targetId: 'default_packages',
        targetTitle: 'Tüm Üyelik Paketleri',
        itemCount: packagesToSave.length,
        summary: `${packagesToSave.length} varsayılan üyelik paketi yapılandırıldı.`,
      });
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleAdminRenewMembership = async (params: {
    targetUserId: string;
    memberName: string;
    selectedPackage: MembershipPackageDoc;
    paymentMethod: PaymentMethod;
    existingMembership: UserMembershipDoc | null;
  }) => {
    setBusyMembershipKey(`mem_${params.targetUserId}`);
    try {
      const result = await purchaseOrRenewMembership({
        userId: params.targetUserId,
        memberName: params.memberName,
        selectedPackage: params.selectedPackage,
        paymentMethod: params.paymentMethod,
        existingMembership: params.existingMembership,
        reviewedByAdminName: resolvedAdminName,
      });
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'membership_update',
        targetType: 'membership',
        targetId: params.targetUserId,
        targetTitle: params.memberName,
        summary: `${params.memberName} üyeliği yenilendi (${params.selectedPackage.name}, ${params.paymentMethod}).`,
      });
      return result;
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleAdminMembershipStatusChange = async (
    targetUserId: string,
    status: MembershipStatus,
    reason: string = ''
  ) => {
    setBusyMembershipKey(`mem_${targetUserId}`);
    try {
      await adminSetMembershipStatus(
        targetUserId,
        status,
        resolvedAdminName,
        reason
      );
      const memberLabel = userDisplayNames[targetUserId] || targetUserId;
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'membership_update',
        targetType: 'membership',
        targetId: targetUserId,
        targetTitle: memberLabel,
        summary: `${memberLabel} üyelik durumu "${status}" olarak güncellendi.${
          reason ? ` Not: ${reason}` : ''
        }`,
      });
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleAdminCheckIn = async (
    rawCodeOrUid: string,
    entryMethod: CheckInEntryMethod
  ): Promise<QrScanOutcome> => {
    const parsedUid = parseMemberQrValue(rawCodeOrUid);
    if (!parsedUid) {
      throw new Error(
        'Geçersiz QR kodu formatı. Kod "AKIN:MEMBER:<ÜyeID>" biçiminde olmalıdır.'
      );
    }

    setBusyMembershipKey(`chk_${parsedUid}`);
    try {
      const lookup = await lookupMemberMembershipAndProfile(parsedUid);
      const displayMemberName =
        userDisplayNames[parsedUid] || lookup.memberName;

      const recorded = await recordGymCheckIn({
        targetUserId: parsedUid,
        memberName: displayMemberName,
        entryMethod,
        membershipStatus: lookup.effectiveStatus,
      });

      const isAllowed = lookup.effectiveStatus === 'aktif';
      return {
        ok: isAllowed,
        memberName: displayMemberName,
        userId: parsedUid,
        membershipStatus: lookup.effectiveStatus,
        checkInDate: recorded.checkInDate,
        checkInTime: recorded.checkInTime,
        message: isAllowed
          ? `${displayMemberName} için giriş onaylandı (${recorded.checkInTime}).`
          : `${displayMemberName} girişi kaydedildi ancak üyelik durumu: ${lookup.effectiveStatus}.`,
      };
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleDeleteCheckIn = async (docPath: string) => {
    setBusyMembershipKey(docPath);
    try {
      await deleteDoc(doc(db, docPath));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleAdminCheckOut = async (
    targetUserId: string,
    checkInId: string
  ) => {
    setBusyMembershipKey(`chkout_${checkInId}`);
    try {
      return await recordGymCheckOut({ targetUserId, checkInId });
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleCreateAidatDue = async (params: {
    userId: string;
    memberName: string;
    packageId: MembershipPackageId;
    packageName: string;
    durationMonths: 1 | 3 | 6 | 12;
    amountTry: number;
    dueDate: string;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => {
    setBusyMembershipKey(`aidat_create_${params.userId}`);
    try {
      const paymentId = await createAidatDuePayment({
        ...params,
        status: params.dueDate < todayDateStr ? 'gecikmiş' : 'beklemede',
      });
      void createNotification({
        recipientUserId: params.userId,
        senderId: user.uid,
        senderName: resolvedAdminName,
        type: 'dues_reminder',
        title: 'Yeni Aidat Ödeme Planı',
        message: `${params.packageName} için ${params.amountTry} ₺ tutarındaki aidat kaydı oluşturuldu (Son ödeme: ${params.dueDate}).`,
        actionView: 'membership',
        relatedId: paymentId,
      });
      return paymentId;
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleCollectAidatPayment = async (
    userId: string,
    paymentId: string,
    paymentMethod: PaymentMethod
  ) => {
    setBusyMembershipKey(`aidat_pay_${paymentId}`);
    try {
      return await markAidatPaymentPaid({ userId, paymentId, paymentMethod });
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleSendDuesReminder = async (payment: MembershipPaymentDoc) => {
    setBusyMembershipKey(`aidat_rem_${payment.id}`);
    try {
      await createNotification({
        recipientUserId: payment.userId,
        senderId: user.uid,
        senderName: resolvedAdminName,
        type: 'dues_reminder',
        title: 'Aidat Ödeme Hatırlatması',
        message: `${payment.packageName} kapsamındaki ${payment.amountTry} ₺ tutarındaki aidat ödemenizi Üyelik sayfasından tamamlayabilirsiniz.`,
        actionView: 'membership',
        relatedId: payment.id,
      });
      return true;
    } finally {
      setBusyMembershipKey(null);
    }
  };

  const handleSendInactivityReminder = async (
    memberId: string,
    memberName: string,
    daysInactive: number | null
  ): Promise<boolean> => {
    setBusyMembershipKey(`remind_${memberId}`);
    try {
      await createNotification({
        recipientUserId: memberId,
        senderId: user.uid,
        senderName: resolvedAdminName,
        type: 'inactivity_reminder',
        title: `Seni Salonda Özledik, ${memberName}!`,
        message:
          daysInactive !== null
            ? `Son salon girişinin üzerinden ${daysInactive} gün geçti. Kısa bir antrenmanla rutinine geri dönmeye ne dersin?`
            : `Aktif üyeliğin seni bekliyor! QR kodunla bugün ilk salon girişini gerçekleştirebilirsin.`,
        actionView: 'membership',
      });
      return true;
    } finally {
      setBusyMembershipKey(null);
    }
  };

  return {
    adminPackages,
    adminMemberships,
    adminPayments,
    adminCheckIns,
    todayCheckInsCount,
    membershipsLoading,
    checkInsLoading,
    busyMembershipKey,
    handleSavePackage,
    handleSeedAllPackages,
    handleAdminRenewMembership,
    handleAdminMembershipStatusChange,
    handleAdminCheckIn,
    handleAdminCheckOut,
    handleDeleteCheckIn,
    handleCreateAidatDue,
    handleCollectAidatPayment,
    handleSendDuesReminder,
    handleSendInactivityReminder,
  };
}
