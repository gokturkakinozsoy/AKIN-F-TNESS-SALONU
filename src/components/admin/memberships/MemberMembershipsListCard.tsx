import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Download,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import type {
  MembershipPackageDoc,
  MembershipStatus,
  PaymentMethod,
  UserMembershipDoc,
} from '../../../types/fitness';
import {
  diffDaysBetween,
  formatCurrencyTry,
  formatTurkishDate,
  getEffectiveMembershipStatus,
} from '../../../utils/membershipHelpers';

export type AdminMembershipStatusFilter =
  | 'all'
  | 'aktif'
  | 'dondurulmuş'
  | 'süresi dolmuş'
  | 'expiring-soon';

interface MemberMembershipsListCardProps {
  filteredMemberships: UserMembershipDoc[];
  draftPackages: MembershipPackageDoc[];
  todayDateStr: string;
  loading: boolean;
  busyKey: string | null;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: AdminMembershipStatusFilter;
  setStatusFilter: (f: AdminMembershipStatusFilter) => void;
  onExportMembershipsCsv: () => void;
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
}

export default function MemberMembershipsListCard({
  filteredMemberships,
  draftPackages,
  todayDateStr,
  loading,
  busyKey,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  onExportMembershipsCsv,
  onAdminRenewMembership,
  onAdminStatusChange,
}: MemberMembershipsListCardProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div>
          <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
            {t('admin.memberships.memberMembershipsTitle', {
              count: filteredMemberships.length,
            })}
          </h3>
          <p className="text-xs text-[#94a3b8]">
            {t('admin.memberships.memberMembershipsDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('admin.memberships.searchMemberPkgPlaceholder')}
              className="pl-8 pr-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as AdminMembershipStatusFilter)
            }
            className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
          >
            <option value="all">
              {t('admin.memberships.filterAllStatuses')}
            </option>
            <option value="aktif">
              {t('admin.memberships.membershipStatuses.aktif')}
            </option>
            <option value="expiring-soon">
              {t('admin.memberships.filterExpiringSoon')}
            </option>
            <option value="dondurulmuş">
              {t('admin.memberships.membershipStatuses.dondurulmuş')}
            </option>
            <option value="süresi dolmuş">
              {t('admin.memberships.membershipStatuses.süresi dolmuş')}
            </option>
          </select>

          <button
            type="button"
            onClick={onExportMembershipsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.1] hover:border-[#00ff66] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('admin.memberships.csvDownload')}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-[#94a3b8] py-8 text-center">
          {t('admin.memberships.loadingMemberships')}
        </p>
      ) : filteredMemberships.length === 0 ? (
        <p className="text-xs text-[#94a3b8] py-8 text-center">
          {t('admin.memberships.emptyMemberships')}
        </p>
      ) : (
        <div className="space-y-3">
          {filteredMemberships.map((mem) => {
            const eff = getEffectiveMembershipStatus(mem, todayDateStr);
            const daysLeft = diffDaysBetween(todayDateStr, mem.endDate);
            const isBusy = busyKey === `mem_${mem.userId}`;
            const currentPkg =
              draftPackages.find((p) => p.packageId === mem.packageId) ||
              draftPackages[0];

            return (
              <div
                key={mem.docPath || mem.userId}
                className="bg-[#121416] border border-white/[0.07] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#e2e8f0]">
                      {mem.memberName}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        eff === 'aktif'
                          ? 'bg-[#00ff66]/15 text-[#00ff66]'
                          : eff === 'dondurulmuş'
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'bg-red-500/15 text-red-300'
                      }`}
                    >
                      {t(`admin.memberships.membershipStatuses.${eff}`, {
                        defaultValue: eff,
                      })}
                    </span>
                    {eff === 'aktif' && daysLeft >= 0 && daysLeft <= 7 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                        {t('admin.memberships.daysLeftBadge', {
                          days: daysLeft,
                        })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#94a3b8] tabular-nums">
                    {mem.packageName} ({formatCurrencyTry(mem.priceTry)}) ·{' '}
                    {formatTurkishDate(mem.startDate, locale)} →{' '}
                    <strong className="text-[#e2e8f0]">
                      {formatTurkishDate(mem.endDate, locale)}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void onAdminRenewMembership({
                        targetUserId: mem.userId,
                        memberName: mem.memberName,
                        selectedPackage: currentPkg,
                        paymentMethod: 'Salon Veznesi',
                        existingMembership: mem,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/30 hover:bg-[#00ff66] hover:text-[#121416] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {t('admin.memberships.renewMonthsBtn', {
                        months: currentPkg.durationMonths,
                      })}
                    </span>
                  </button>

                  {eff !== 'dondurulmuş' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void onAdminStatusChange(
                          mem.userId,
                          'dondurulmuş',
                          t('admin.memberships.freezeReasonAdmin')
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1a1d20] text-sky-300 border border-sky-500/30 hover:bg-sky-500/10 cursor-pointer disabled:opacity-40"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>{t('admin.memberships.freezeBtn')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void onAdminStatusChange(mem.userId, 'aktif', '')
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1a1d20] text-[#00ff66] border border-[#00ff66]/30 hover:bg-[#00ff66]/10 cursor-pointer disabled:opacity-40"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>{t('admin.memberships.activateBtn')}</span>
                    </button>
                  )}

                  {eff !== 'süresi dolmuş' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void onAdminStatusChange(
                          mem.userId,
                          'süresi dolmuş',
                          ''
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1a1d20] text-red-300 border border-red-500/30 hover:bg-red-500/10 cursor-pointer disabled:opacity-40"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{t('admin.memberships.markExpiredBtn')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
