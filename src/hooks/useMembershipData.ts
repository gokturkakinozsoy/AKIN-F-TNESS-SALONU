import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { useMutation, useQuery } from '@tanstack/react-query';
import { db } from '../firebase';
import type {
  GymCheckInDoc,
  MembershipPackageDoc,
  MembershipPaymentDoc,
  PaymentMethod,
  UserMembershipDoc,
} from '../types/fitness';
import {
  buildMemberQrValue,
  computeAttendanceStats,
  computeAttendanceStreakAndGrid,
  computeDuesSummary,
  DEFAULT_MEMBERSHIP_PACKAGES,
  getEffectiveMembershipStatus,
  getExpiryReminderInfo,
  getTurkeyDateStr,
  mergeWithDefaultPackages,
} from '../utils/membershipHelpers';
import {
  markAidatPaymentPaid,
  purchaseOrRenewMembership,
  recordGymCheckIn,
  recordGymCheckOut,
  toggleMembershipFreeze,
} from '../services/membershipService';
import {
  useFirestoreCollectionQuery,
  useFirestoreDocumentQuery,
} from './useFirestoreSubscriptionQuery';

export function useMembershipData(currentUser: User | null) {
  const uid = currentUser?.uid ?? 'anon';
  const [busyAction, setBusyAction] = useState(false);

  const { data: packages = DEFAULT_MEMBERSHIP_PACKAGES, isLoading: packagesLoading } =
    useQuery<MembershipPackageDoc[]>({
      queryKey: ['membershipPackages'],
      queryFn: async () => {
        try {
          const pkgQuery = query(
            collection(db, 'membershipPackages'),
            where('isActive', '==', true),
            limit(10)
          );
          const snapshot = await getDocs(pkgQuery);
          const remoteList: MembershipPackageDoc[] = [];
          snapshot.forEach((docSnap) => {
            remoteList.push(docSnap.data() as MembershipPackageDoc);
          });
          return mergeWithDefaultPackages(remoteList);
        } catch {
          return DEFAULT_MEMBERSHIP_PACKAGES;
        }
      },
      staleTime: 5 * 60_000,
    });

  const { data: membership, isLoading: membershipLoading } =
    useFirestoreDocumentQuery<UserMembershipDoc | null>({
      queryKey: ['membershipCurrent', uid],
      firestorePath: `users/${uid}/memberships/current`,
      enabled: Boolean(currentUser),
      initialData: null,
      buildRef: () => doc(db, 'users', uid, 'memberships', 'current'),
      mapSnapshot: (docSnap) =>
        docSnap.exists()
          ? {
              id: docSnap.id,
              docPath: docSnap.ref.path,
              ...(docSnap.data() as Omit<UserMembershipDoc, 'id' | 'docPath'>),
            }
          : null,
    });

  const { data: payments, isLoading: paymentsLoading } =
    useFirestoreCollectionQuery<MembershipPaymentDoc>({
      queryKey: ['membershipPayments', uid],
      firestorePath: `users/${uid}/payments`,
      enabled: Boolean(currentUser),
      initialData: [],
      buildQuery: () =>
        query(
          collection(db, 'users', uid, 'payments'),
          where('userId', '==', uid),
          limit(100)
        ),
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

  const { data: checkIns, isLoading: checkInsLoading } =
    useFirestoreCollectionQuery<GymCheckInDoc>({
      queryKey: ['membershipCheckIns', uid],
      firestorePath: `users/${uid}/checkIns`,
      enabled: Boolean(currentUser),
      initialData: [],
      buildQuery: () =>
        query(
          collection(db, 'users', uid, 'checkIns'),
          where('userId', '==', uid),
          limit(200)
        ),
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

  const todayStr = useMemo(() => getTurkeyDateStr(), []);
  const effectiveStatus = useMemo(
    () => getEffectiveMembershipStatus(membership, todayStr),
    [membership, todayStr]
  );
  const expiryReminder = useMemo(
    () => getExpiryReminderInfo(membership, todayStr),
    [membership, todayStr]
  );
  const attendanceStats = useMemo(
    () => computeAttendanceStats(checkIns, todayStr),
    [checkIns, todayStr]
  );
  const attendanceStreak = useMemo(
    () => computeAttendanceStreakAndGrid(checkIns, todayStr),
    [checkIns, todayStr]
  );
  const duesSummary = useMemo(
    () => computeDuesSummary(payments, todayStr),
    [payments, todayStr]
  );
  const qrValue = useMemo(
    () => (currentUser ? buildMemberQrValue(currentUser.uid) : ''),
    [currentUser]
  );

  const activePackages = useMemo(
    () => packages.filter((p) => p.isActive),
    [packages]
  );

  const purchaseMutation = useMutation({
    mutationFn: purchaseOrRenewMembership,
  });

  const freezeMutation = useMutation({
    mutationFn: (vars: {
      uid: string;
      nextStatus: 'aktif' | 'dondurulmuş';
      reason: string;
    }) => toggleMembershipFreeze(vars.uid, vars.nextStatus, vars.reason),
  });

  const checkInMutation = useMutation({
    mutationFn: recordGymCheckIn,
  });

  const checkOutMutation = useMutation({
    mutationFn: recordGymCheckOut,
  });

  const payAidatMutation = useMutation({
    mutationFn: markAidatPaymentPaid,
  });

  const handlePurchaseOrRenew = async (
    selectedPackage: MembershipPackageDoc,
    paymentMethod: PaymentMethod,
    posMeta?: {
      paymentProvider?: 'stripe' | 'iyzico' | 'manual';
      providerTransactionId?: string;
      receiptNumber?: string;
      cardLast4?: string;
      cardBrand?: string;
    }
  ) => {
    if (!currentUser) {
      throw new Error('Üyelik işlemi için giriş yapmalısınız.');
    }
    setBusyAction(true);
    try {
      const memberName =
        currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye';
      return await purchaseMutation.mutateAsync({
        userId: currentUser.uid,
        memberName,
        selectedPackage,
        paymentMethod,
        existingMembership: membership,
        posMeta,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleFreeze = async (
    nextStatus: 'aktif' | 'dondurulmuş',
    reason: string = ''
  ) => {
    if (!currentUser || !membership) return;
    setBusyAction(true);
    try {
      await freezeMutation.mutateAsync({
        uid: currentUser.uid,
        nextStatus,
        reason,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSelfCheckIn = async () => {
    if (!currentUser) {
      throw new Error('QR giriş için oturum açmalısınız.');
    }
    setBusyAction(true);
    try {
      const memberName =
        currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye';
      return await checkInMutation.mutateAsync({
        targetUserId: currentUser.uid,
        memberName,
        entryMethod: 'QR Okuma',
        membershipStatus: effectiveStatus,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSelfCheckOut = async (checkInId: string) => {
    if (!currentUser) {
      throw new Error('Çıkış işlemi için oturum açmalısınız.');
    }
    setBusyAction(true);
    try {
      return await checkOutMutation.mutateAsync({
        targetUserId: currentUser.uid,
        checkInId,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handlePayPendingAidat = async (
    paymentId: string,
    paymentMethod: PaymentMethod,
    posMeta?: {
      paymentProvider?: 'stripe' | 'iyzico' | 'manual';
      providerTransactionId?: string;
      receiptNumber?: string;
      cardLast4?: string;
      cardBrand?: string;
    }
  ) => {
    if (!currentUser) {
      throw new Error('Aidat ödemesi için giriş yapmalısınız.');
    }
    setBusyAction(true);
    try {
      return await payAidatMutation.mutateAsync({
        userId: currentUser.uid,
        paymentId,
        paymentMethod,
        posMeta,
      });
    } finally {
      setBusyAction(false);
    }
  };

  return {
    packages: activePackages,
    packagesLoading,
    membership,
    membershipLoading,
    effectiveStatus,
    expiryReminder,
    payments,
    paymentsLoading,
    duesSummary,
    checkIns,
    checkInsLoading,
    attendanceStats,
    attendanceStreak,
    todayStr,
    qrValue,
    busyAction,
    handlePurchaseOrRenew,
    handleToggleFreeze,
    handleSelfCheckIn,
    handleSelfCheckOut,
    handlePayPendingAidat,
  };
}
