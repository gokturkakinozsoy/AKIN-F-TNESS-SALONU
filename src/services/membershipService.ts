import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CheckInEntryMethod,
  MembershipPackageDoc,
  MembershipPackageId,
  MembershipPaymentDoc,
  MembershipStatus,
  PaymentMethod,
  PaymentProviderMode,
  UserMembershipDoc,
} from '../types/fitness';
import {
  buildMemberQrValue,
  computeRenewalPeriod,
  getEffectiveMembershipStatus,
  getTurkeyDateStr,
  getTurkeyTimeStr,
} from '../utils/membershipHelpers';
import { buildReceiptNumber } from '../utils/paymentReceiptPdf';

export interface PosPaymentMetadata {
  paymentProvider?: PaymentProviderMode;
  providerTransactionId?: string;
  receiptNumber?: string;
  cardLast4?: string;
  cardBrand?: string;
}

export interface PurchaseMembershipInput {
  userId: string;
  memberName: string;
  selectedPackage: MembershipPackageDoc;
  paymentMethod: PaymentMethod;
  existingMembership: UserMembershipDoc | null;
  reviewedByAdminName?: string;
  posMeta?: PosPaymentMetadata;
}

export async function purchaseOrRenewMembership({
  userId,
  memberName,
  selectedPackage,
  paymentMethod,
  existingMembership,
  reviewedByAdminName,
  posMeta,
}: PurchaseMembershipInput): Promise<{
  startDate: string;
  endDate: string;
  transactionType: 'Yeni Üyelik' | 'Üyelik Yenileme';
  payment: MembershipPaymentDoc;
}> {
  const safeName = memberName.trim().slice(0, 100) || 'Üye';
  const todayStr = getTurkeyDateStr();
  const { startDate, endDate, transactionType } = computeRenewalPeriod(
    existingMembership,
    selectedPackage.durationMonths,
    todayStr
  );

  const membershipRef = doc(db, 'users', userId, 'memberships', 'current');
  const paymentId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const paymentRef = doc(db, 'users', userId, 'payments', paymentId);

  const batch = writeBatch(db);

  if (existingMembership) {
    const updatePayload: Record<string, unknown> = {
      packageId: selectedPackage.packageId,
      packageName: selectedPackage.name.slice(0, 80),
      durationMonths: selectedPackage.durationMonths,
      priceTry: selectedPackage.priceTry,
      startDate,
      endDate,
      status: 'aktif',
      frozenAt: '',
      freezeReason: '',
      updatedAt: serverTimestamp(),
    };
    if (reviewedByAdminName) {
      updatePayload.reviewedBy = reviewedByAdminName.slice(0, 100);
    }
    batch.update(membershipRef, updatePayload);
  } else {
    const createPayload: Record<string, unknown> = {
      userId,
      memberName: safeName,
      packageId: selectedPackage.packageId,
      packageName: selectedPackage.name.slice(0, 80),
      durationMonths: selectedPackage.durationMonths,
      priceTry: selectedPackage.priceTry,
      startDate,
      endDate,
      status: 'aktif',
      frozenAt: '',
      freezeReason: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (reviewedByAdminName) {
      createPayload.reviewedBy = reviewedByAdminName.slice(0, 100);
    }
    batch.set(membershipRef, createPayload);
  }

  const periodStart =
    transactionType === 'Üyelik Yenileme' &&
    existingMembership &&
    getEffectiveMembershipStatus(existingMembership, todayStr) === 'aktif'
      ? existingMembership.endDate
      : startDate;

  const receiptNumber =
    posMeta?.receiptNumber?.slice(0, 64) ||
    buildReceiptNumber({
      id: paymentId,
      paidDate: todayStr,
      periodStart,
    });
  const paymentProvider: PaymentProviderMode = posMeta?.paymentProvider || 'manual';

  const paymentWritePayload: Record<string, unknown> = {
    userId,
    memberName: safeName,
    packageId: selectedPackage.packageId,
    packageName: selectedPackage.name.slice(0, 80),
    durationMonths: selectedPackage.durationMonths,
    amountTry: selectedPackage.priceTry,
    paymentMethod,
    transactionType,
    periodStart,
    periodEnd: endDate,
    status: 'ödendi',
    paidDate: todayStr,
    paymentProvider,
    receiptNumber,
    createdAt: serverTimestamp(),
  };

  if (posMeta?.providerTransactionId) {
    paymentWritePayload.providerTransactionId = posMeta.providerTransactionId.slice(0, 128);
  }
  if (posMeta?.cardLast4 && /^[0-9]{4}$/.test(posMeta.cardLast4)) {
    paymentWritePayload.cardLast4 = posMeta.cardLast4;
  }
  if (posMeta?.cardBrand) {
    paymentWritePayload.cardBrand = posMeta.cardBrand.slice(0, 30);
  }

  batch.set(paymentRef, paymentWritePayload);

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Ödeme kaydı için internet bağlantısı gereklidir.');
  }

  try {
    await batch.commit();
    const createdPayment: MembershipPaymentDoc = {
      id: paymentId,
      docPath: `users/${userId}/payments/${paymentId}`,
      userId,
      memberName: safeName,
      packageId: selectedPackage.packageId,
      packageName: selectedPackage.name.slice(0, 80),
      durationMonths: selectedPackage.durationMonths,
      amountTry: selectedPackage.priceTry,
      paymentMethod,
      transactionType,
      periodStart,
      periodEnd: endDate,
      status: 'ödendi',
      paidDate: todayStr,
      paymentProvider,
      receiptNumber,
      providerTransactionId: posMeta?.providerTransactionId?.slice(0, 128),
      cardLast4:
        posMeta?.cardLast4 && /^[0-9]{4}$/.test(posMeta.cardLast4)
          ? posMeta.cardLast4
          : undefined,
      cardBrand: posMeta?.cardBrand?.slice(0, 30),
    };
    return { startDate, endDate, transactionType, payment: createdPayment };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${userId}/memberships/current`
    );
    throw error;
  }
}

export async function toggleMembershipFreeze(
  userId: string,
  nextStatus: 'aktif' | 'dondurulmuş',
  freezeReason: string = '',
  reviewedByAdminName?: string
): Promise<void> {
  const path = `users/${userId}/memberships/current`;
  const todayStr = getTurkeyDateStr();
  const payload: Record<string, unknown> = {
    status: nextStatus,
    frozenAt: nextStatus === 'dondurulmuş' ? todayStr : '',
    freezeReason:
      nextStatus === 'dondurulmuş' ? freezeReason.trim().slice(0, 200) : '',
    updatedAt: serverTimestamp(),
  };
  if (reviewedByAdminName) {
    payload.reviewedBy = reviewedByAdminName.slice(0, 100);
  }

  try {
    await updateDoc(doc(db, 'users', userId, 'memberships', 'current'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function adminSetMembershipStatus(
  userId: string,
  status: MembershipStatus,
  adminName: string,
  freezeReason: string = ''
): Promise<void> {
  const path = `users/${userId}/memberships/current`;
  const todayStr = getTurkeyDateStr();
  try {
    await updateDoc(doc(db, 'users', userId, 'memberships', 'current'), {
      status,
      frozenAt: status === 'dondurulmuş' ? todayStr : '',
      freezeReason:
        status === 'dondurulmuş' ? freezeReason.trim().slice(0, 200) : '',
      reviewedBy: adminName.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function saveMembershipPackageConfig(
  pkg: MembershipPackageDoc,
  adminName: string
): Promise<void> {
  const path = `membershipPackages/${pkg.packageId}`;
  const cleanFeatures = pkg.features
    .map((f) => f.trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 10);
  if (cleanFeatures.length === 0) {
    cleanFeatures.push('Tüm salon ekipmanlarına erişim');
  }

  try {
    await setDoc(doc(db, 'membershipPackages', pkg.packageId), {
      packageId: pkg.packageId,
      name: pkg.name.trim().slice(0, 80),
      durationMonths: pkg.durationMonths,
      priceTry: Math.max(1, Math.min(500000, Math.round(Number(pkg.priceTry) || 0))),
      description: pkg.description.trim().slice(0, 240),
      features: cleanFeatures,
      isActive: Boolean(pkg.isActive),
      updatedBy: adminName.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function recordGymCheckIn(params: {
  targetUserId: string;
  memberName: string;
  entryMethod: CheckInEntryMethod;
  membershipStatus: MembershipStatus | 'yok';
  relatedClassTitle?: string;
}): Promise<{
  checkInId: string;
  checkInDate: string;
  checkInTime: string;
}> {
  const { targetUserId, memberName, entryMethod, membershipStatus, relatedClassTitle } = params;
  const checkInId = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date();
  const checkInDate = getTurkeyDateStr(now);
  const checkInTime = getTurkeyTimeStr(now);
  const path = `users/${targetUserId}/checkIns/${checkInId}`;

  const payload: Record<string, unknown> = {
    userId: targetUserId,
    memberName: memberName.trim().slice(0, 100) || 'Üye',
    qrCode: buildMemberQrValue(targetUserId),
    checkInDate,
    checkInTime,
    entryMethod,
    membershipStatus,
    createdAt: serverTimestamp(),
  };

  if (relatedClassTitle && relatedClassTitle.trim()) {
    payload.relatedClassTitle = relatedClassTitle.trim().slice(0, 120);
  }

  try {
    await setDoc(doc(db, 'users', targetUserId, 'checkIns', checkInId), payload);

    // Salon anlık doluluk sayacını güvenli biçimde +1 artır (doküman yoksa veya doluysa sessiz geç)
    try {
      const occRef = doc(db, 'gymStatus', 'occupancy');
      const occSnap = await getDoc(occRef);
      if (occSnap.exists()) {
        const occ = occSnap.data() as { currentCount?: number; maxCapacity?: number };
        const current = Number(occ.currentCount) || 0;
        const max = Number(occ.maxCapacity) || 80;
        if (current < max) {
          await updateDoc(occRef, {
            currentCount: current + 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // Doluluk sayacı ikincil bilgidir; ana giriş kaydını engellemez.
    }

    return { checkInId, checkInDate, checkInTime };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function recordGymCheckOut(params: {
  targetUserId: string;
  checkInId: string;
}): Promise<string> {
  const checkOutTime = getTurkeyTimeStr(new Date());
  const path = `users/${params.targetUserId}/checkIns/${params.checkInId}`;
  try {
    await updateDoc(doc(db, 'users', params.targetUserId, 'checkIns', params.checkInId), {
      checkOutTime,
    });

    try {
      const occRef = doc(db, 'gymStatus', 'occupancy');
      const occSnap = await getDoc(occRef);
      if (occSnap.exists()) {
        const occ = occSnap.data() as { currentCount?: number };
        const current = Number(occ.currentCount) || 0;
        if (current > 0) {
          await updateDoc(occRef, {
            currentCount: current - 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // Doluluk sayacı opsiyonel senkron
    }

    return checkOutTime;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function createAidatDuePayment(params: {
  userId: string;
  memberName: string;
  packageId: MembershipPackageId;
  packageName: string;
  durationMonths: 1 | 3 | 6 | 12;
  amountTry: number;
  dueDate: string;
  paymentMethod: PaymentMethod;
  status?: 'beklemede' | 'ödendi' | 'gecikmiş';
  notes?: string;
}): Promise<string> {
  const paymentId = `aidat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${params.userId}/payments/${paymentId}`;
  const todayStr = getTurkeyDateStr();
  const safeDueDate = /^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)
    ? params.dueDate
    : todayStr;
  const periodEnd =
    safeDueDate >= todayStr ? safeDueDate : todayStr;
  const status = params.status || 'beklemede';

  const payload: Record<string, unknown> = {
    userId: params.userId,
    memberName: params.memberName.trim().slice(0, 100) || 'Üye',
    packageId: params.packageId,
    packageName: params.packageName.trim().slice(0, 80) || 'Aylık Aidat',
    durationMonths: params.durationMonths,
    amountTry: Math.max(1, Math.min(500000, Math.round(Number(params.amountTry) || 0))),
    paymentMethod: params.paymentMethod,
    transactionType: 'Aidat Tahsilatı',
    periodStart: todayStr <= safeDueDate ? todayStr : safeDueDate,
    periodEnd,
    status,
    dueDate: safeDueDate,
    paidDate: status === 'ödendi' ? todayStr : '',
    notes: (params.notes || '').trim().slice(0, 200),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', params.userId, 'payments', paymentId), payload);
    return paymentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function markAidatPaymentPaid(params: {
  userId: string;
  paymentId: string;
  paymentMethod: PaymentMethod;
  posMeta?: PosPaymentMetadata;
}): Promise<{ paidDate: string; receiptNumber: string }> {
  const todayStr = getTurkeyDateStr();
  const path = `users/${params.userId}/payments/${params.paymentId}`;
  const receiptNumber =
    params.posMeta?.receiptNumber?.slice(0, 64) ||
    buildReceiptNumber({
      id: params.paymentId,
      paidDate: todayStr,
      periodStart: todayStr,
    });

  const updatePayload: Record<string, unknown> = {
    status: 'ödendi',
    paymentMethod: params.paymentMethod,
    paidDate: todayStr,
    paymentProvider: params.posMeta?.paymentProvider || 'manual',
    receiptNumber,
    updatedAt: serverTimestamp(),
  };

  if (params.posMeta?.providerTransactionId) {
    updatePayload.providerTransactionId = params.posMeta.providerTransactionId.slice(0, 128);
  }
  if (params.posMeta?.cardLast4 && /^[0-9]{4}$/.test(params.posMeta.cardLast4)) {
    updatePayload.cardLast4 = params.posMeta.cardLast4;
  }
  if (params.posMeta?.cardBrand) {
    updatePayload.cardBrand = params.posMeta.cardBrand.slice(0, 30);
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Ödeme kaydı için internet bağlantısı gereklidir.');
  }

  try {
    await updateDoc(
      doc(db, 'users', params.userId, 'payments', params.paymentId),
      updatePayload
    );
    return { paidDate: todayStr, receiptNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function lookupMemberMembershipAndProfile(
  targetUserId: string
): Promise<{
  memberName: string;
  membership: UserMembershipDoc | null;
  effectiveStatus: MembershipStatus | 'yok';
}> {
  const [userSnap, memSnap] = await Promise.all([
    getDoc(doc(db, 'users', targetUserId)),
    getDoc(doc(db, 'users', targetUserId, 'memberships', 'current')),
  ]);

  const userData = userSnap.exists()
    ? (userSnap.data() as { displayName?: string })
    : null;
  const membership = memSnap.exists()
    ? ({
        id: memSnap.id,
        docPath: memSnap.ref.path,
        ...(memSnap.data() as Omit<UserMembershipDoc, 'id' | 'docPath'>),
      } as UserMembershipDoc)
    : null;

  const memberName =
    membership?.memberName || userData?.displayName || `Üye (${targetUserId.slice(0, 6)})`;

  return {
    memberName,
    membership,
    effectiveStatus: getEffectiveMembershipStatus(membership),
  };
}

export function getPackageLabelById(id: MembershipPackageId): string {
  switch (id) {
    case 'monthly':
      return 'Aylık';
    case 'quarterly':
      return '3 Aylık';
    case 'semiannual':
      return '6 Aylık';
    case 'yearly':
      return 'Yıllık';
  }
}
