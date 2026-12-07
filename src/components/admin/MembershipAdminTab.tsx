import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  MembershipPackageDoc,
  MembershipPackageId,
  MembershipPaymentDoc,
  MembershipStatus,
  PaymentMethod,
  UserMembershipDoc,
} from '../../types/fitness';
import type { AdminUserOption } from '../../hooks/useAdminPanelData';
import {
  diffDaysBetween,
  formatCurrencyTry,
  getEffectiveMembershipStatus,
  getEffectivePaymentStatus,
} from '../../utils/membershipHelpers';
import { exportRowsToCsv } from '../../utils/csvExport';
import PackagePricingManagerCard from './memberships/PackagePricingManagerCard';
import QuickAssignAndAidatSection from './memberships/QuickAssignAndAidatSection';
import MemberMembershipsListCard, {
  type AdminMembershipStatusFilter,
} from './memberships/MemberMembershipsListCard';
import AdminPaymentsLedgerCard from './memberships/AdminPaymentsLedgerCard';

interface MembershipAdminTabProps {
  packages: MembershipPackageDoc[];
  memberships: UserMembershipDoc[];
  payments: MembershipPaymentDoc[];
  registeredUsers: AdminUserOption[];
  todayDateStr: string;
  loading: boolean;
  busyKey: string | null;
  onSavePackage: (pkg: MembershipPackageDoc) => Promise<void>;
  onSeedAllPackages: (pkgs: MembershipPackageDoc[]) => Promise<void>;
  onAdminRenewMembership: (params: {
    targetUserId: string;
    memberName: string;
    selectedPackage: MembershipPackageDoc;
    paymentMethod: PaymentMethod;
    existingMembership: UserMembershipDoc | null;
  }) => Promise<unknown>;
  onAdminStatusChange: (
    targetUserId: string,
    status: MembershipStatus,
    reason?: string
  ) => Promise<void>;
  onCreateAidatDue?: (params: {
    userId: string;
    memberName: string;
    packageId: MembershipPackageId;
    packageName: string;
    durationMonths: 1 | 3 | 6 | 12;
    amountTry: number;
    dueDate: string;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => Promise<string>;
  onCollectAidatPayment?: (
    userId: string,
    paymentId: string,
    paymentMethod: PaymentMethod
  ) => Promise<unknown>;
  onSendDuesReminder?: (payment: MembershipPaymentDoc) => Promise<boolean>;
}

export default function MembershipAdminTab({
  packages,
  memberships,
  payments,
  registeredUsers,
  todayDateStr,
  loading,
  busyKey,
  onSavePackage,
  onSeedAllPackages,
  onAdminRenewMembership,
  onAdminStatusChange,
  onCreateAidatDue,
  onCollectAidatPayment,
  onSendDuesReminder,
}: MembershipAdminTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  const [draftPackages, setDraftPackages] =
    useState<MembershipPackageDoc[]>(packages);
  const [savedFeedbackId, setSavedFeedbackId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] =
    useState<AdminMembershipStatusFilter>('all');

  useEffect(() => {
    setDraftPackages(packages);
  }, [packages]);

  const handleDraftChange = (
    packageId: MembershipPackageId,
    patch: Partial<MembershipPackageDoc>
  ) => {
    setDraftPackages((prev) =>
      prev.map((pkg) =>
        pkg.packageId === packageId ? { ...pkg, ...patch } : pkg
      )
    );
  };

  const handleSaveSinglePackage = async (pkg: MembershipPackageDoc) => {
    await onSavePackage(pkg);
    setSavedFeedbackId(pkg.packageId);
    setTimeout(() => setSavedFeedbackId(null), 2200);
  };

  const handleSyncAll = async () => {
    await onSeedAllPackages(draftPackages);
    setSavedFeedbackId('all');
    setTimeout(() => setSavedFeedbackId(null), 2200);
  };

  const summary = useMemo(() => {
    let activeCount = 0;
    let frozenCount = 0;
    let expiredCount = 0;
    let expiringSoonCount = 0;

    for (const mem of memberships) {
      const eff = getEffectiveMembershipStatus(mem, todayDateStr);
      if (eff === 'aktif') {
        activeCount += 1;
        const left = diffDaysBetween(todayDateStr, mem.endDate);
        if (left >= 0 && left <= 7) expiringSoonCount += 1;
      } else if (eff === 'dondurulmuş') {
        frozenCount += 1;
      } else {
        expiredCount += 1;
      }
    }

    const totalRevenue = payments
      .filter((p) => p.status === 'ödendi')
      .reduce((sum, p) => sum + (Number(p.amountTry) || 0), 0);

    return {
      activeCount,
      frozenCount,
      expiredCount,
      expiringSoonCount,
      totalRevenue,
    };
  }, [memberships, payments, todayDateStr]);

  const unpaidAidatPayments = useMemo(
    () =>
      payments.filter(
        (p) => getEffectivePaymentStatus(p, todayDateStr) !== 'ödendi'
      ),
    [payments, todayDateStr]
  );

  const filteredMemberships = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase(locale);
    return memberships.filter((mem) => {
      const eff = getEffectiveMembershipStatus(mem, todayDateStr);
      const daysLeft = diffDaysBetween(todayDateStr, mem.endDate);
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'expiring-soon'
          ? eff === 'aktif' && daysLeft >= 0 && daysLeft <= 7
          : eff === statusFilter;

      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        mem.memberName.toLocaleLowerCase(locale).includes(q) ||
        mem.packageName.toLocaleLowerCase(locale).includes(q) ||
        mem.userId.toLocaleLowerCase(locale).includes(q)
      );
    });
  }, [memberships, searchQuery, statusFilter, todayDateStr, locale]);

  const handleExportMembershipsCsv = () => {
    const headers = t('admin.memberships.csvMembershipsHeaders', {
      returnObjects: true,
    }) as string[];
    exportRowsToCsv(
      `akin-fitness-uyelikler-${todayDateStr}.csv`,
      headers,
      filteredMemberships.map((m) => {
        const eff = getEffectiveMembershipStatus(m, todayDateStr);
        return [
          m.memberName,
          m.userId,
          m.packageName,
          m.durationMonths,
          m.priceTry,
          m.startDate,
          m.endDate,
          t(`admin.memberships.membershipStatuses.${eff}`, {
            defaultValue: eff,
          }),
        ];
      })
    );
  };

  const handleExportPaymentsCsv = () => {
    const headers = t('admin.memberships.csvPaymentsHeaders', {
      returnObjects: true,
    }) as string[];
    exportRowsToCsv(
      `akin-fitness-tum-odemeler-${todayDateStr}.csv`,
      headers,
      payments.map((p) => [
        p.memberName,
        t(`admin.memberships.txTypes.${p.transactionType}`, {
          defaultValue: p.transactionType,
        }),
        p.packageName,
        p.amountTry,
        t(`admin.memberships.paymentMethods.${p.paymentMethod}`, {
          defaultValue: p.paymentMethod,
        }),
        p.periodStart,
        p.periodEnd,
        t(`admin.memberships.paymentStatuses.${p.status}`, {
          defaultValue: p.status,
        }),
      ])
    );
  };

  return (
    <div className="space-y-10">
      {/* Özet Kartları */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">
            {t('admin.memberships.summaryActive')}
          </p>
          <p className="font-display text-2xl font-bold text-[#00ff66] tabular-nums mt-1">
            {summary.activeCount}
          </p>
        </div>
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">
            {t('admin.memberships.summaryExpiring')}
          </p>
          <p className="font-display text-2xl font-bold text-amber-400 tabular-nums mt-1">
            {summary.expiringSoonCount}
          </p>
        </div>
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">
            {t('admin.memberships.summaryFrozen')}
          </p>
          <p className="font-display text-2xl font-bold text-sky-300 tabular-nums mt-1">
            {summary.frozenCount}
          </p>
        </div>
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">
            {t('admin.memberships.summaryExpired')}
          </p>
          <p className="font-display text-2xl font-bold text-red-400 tabular-nums mt-1">
            {summary.expiredCount}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">
            {t('admin.memberships.summaryRevenue')}
          </p>
          <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums mt-1">
            {formatCurrencyTry(summary.totalRevenue)}
          </p>
        </div>
      </div>

      <PackagePricingManagerCard
        draftPackages={draftPackages}
        busyKey={busyKey}
        savedFeedbackId={savedFeedbackId}
        onDraftChange={handleDraftChange}
        onSaveSinglePackage={handleSaveSinglePackage}
        onSyncAll={handleSyncAll}
      />

      <QuickAssignAndAidatSection
        draftPackages={draftPackages}
        memberships={memberships}
        registeredUsers={registeredUsers}
        unpaidAidatPayments={unpaidAidatPayments}
        todayDateStr={todayDateStr}
        busyKey={busyKey}
        onAdminRenewMembership={onAdminRenewMembership}
        onCreateAidatDue={onCreateAidatDue}
        onCollectAidatPayment={onCollectAidatPayment}
        onSendDuesReminder={onSendDuesReminder}
      />

      <MemberMembershipsListCard
        filteredMemberships={filteredMemberships}
        draftPackages={draftPackages}
        todayDateStr={todayDateStr}
        loading={loading}
        busyKey={busyKey}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onExportMembershipsCsv={handleExportMembershipsCsv}
        onAdminRenewMembership={onAdminRenewMembership}
        onAdminStatusChange={onAdminStatusChange}
      />

      <AdminPaymentsLedgerCard
        payments={payments}
        todayDateStr={todayDateStr}
        onExportPaymentsCsv={handleExportPaymentsCsv}
      />
    </div>
  );
}
