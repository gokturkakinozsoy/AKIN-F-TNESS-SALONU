import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  CalendarDays,
  ChevronRight,
  Clock3,
  CreditCard,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AdminOverviewAnalytics } from '../../../utils/adminAnalytics';
import type { AdminTabType } from '../../../hooks/useAdminPanelData';
import { formatCurrencyTry } from '../../../utils/membershipHelpers';

interface AdminOverviewKpiStripProps {
  analytics: AdminOverviewAnalytics;
  pendingApprovalsSummary?: {
    pendingRoutines: number;
    pendingAppointments: number;
    openReports: number;
    totalPending: number;
  };
  aiTrendSummary?: {
    todayRequests: number;
    last7DaysRequests: number;
    dailySeries: Array<{ date: string; requests: number; users: number }>;
  };
  onNavigateTab?: (tab: AdminTabType) => void;
}

export default function AdminOverviewKpiStrip({
  analytics,
  pendingApprovalsSummary,
  aiTrendSummary,
  onNavigateTab,
}: AdminOverviewKpiStripProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Pano Özetleri: Bugünkü Yeni Kayıt · Onay Bekleyenler · AI Kullanım Trendi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-[#94a3b8] block">
                {t('admin.overview.dailyNewReg')}
              </span>
              <p className="font-display text-3xl font-bold text-[#00ff66] tabular-nums mt-1">
                {analytics.registrationStats.newTodayUsers}
              </p>
            </div>
            <UserPlus className="w-4 h-4 text-[#00ff66] shrink-0" />
          </div>
          <p className="text-[11px] text-[#94a3b8] tabular-nums">
            {t('admin.overview.thisMonthShort')}{' '}
            <strong className="text-[#e2e8f0]">
              {analytics.registrationStats.newThisMonthUsers}
            </strong>{' '}
            · {t('admin.overview.last30DaysShort')}{' '}
            <strong className="text-[#e2e8f0]">
              {analytics.registrationStats.newLast30DaysUsers}
            </strong>{' '}
            {t('admin.overview.newMembersWord')}
          </p>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-[#94a3b8] block">
                {t('admin.overview.pendingModeration')}
              </span>
              <p className="font-display text-3xl font-bold text-amber-300 tabular-nums mt-1">
                {pendingApprovalsSummary?.totalPending ?? 0}
              </p>
            </div>
            <Clock3 className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94a3b8] tabular-nums">
            <span>
              {t('admin.overview.pendingBreakdown', {
                routines: pendingApprovalsSummary?.pendingRoutines ?? 0,
                appointments: pendingApprovalsSummary?.pendingAppointments ?? 0,
                reports: pendingApprovalsSummary?.openReports ?? 0,
              })}
            </span>
            {onNavigateTab && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('routines')}
                  className="text-[#00ff66] font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                >
                  <span>{t('admin.overview.routinesLink')}</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('appointments')}
                  className="text-[#38bdf8] font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                >
                  <span>{t('admin.overview.appointmentsLink')}</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-[#94a3b8] block">
                {t('admin.overview.aiTrend7d')}
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="font-display text-3xl font-bold text-[#38bdf8] tabular-nums">
                  {aiTrendSummary?.last7DaysRequests ?? 0}
                </p>
                <span className="text-xs text-[#94a3b8] tabular-nums">
                  {t('admin.overview.requestsToday', {
                    count: aiTrendSummary?.todayRequests ?? 0,
                  })}
                </span>
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-[#38bdf8] shrink-0" />
          </div>

          <div className="flex items-end justify-between gap-3">
            <div
              className="flex items-end gap-1 h-7 flex-1"
              aria-label={t('admin.overview.aiBarsAria')}
            >
              {(aiTrendSummary?.dailySeries || []).slice(-7).map((day) => {
                const maxReq = Math.max(
                  1,
                  ...(aiTrendSummary?.dailySeries || [])
                    .slice(-7)
                    .map((d) => d.requests)
                );
                const hPct = Math.max(
                  12,
                  Math.round((day.requests / maxReq) * 100)
                );
                return (
                  <div
                    key={day.date}
                    title={t('admin.overview.aiBarTitle', {
                      date: day.date,
                      requests: day.requests,
                      users: day.users,
                    })}
                    className="flex-1 bg-[#38bdf8]/75 rounded-t-sm min-w-[6px]"
                    style={{
                      height: `${day.requests > 0 ? hPct : 12}%`,
                      opacity: day.requests > 0 ? 1 : 0.25,
                    }}
                  />
                );
              })}
              {(!aiTrendSummary || aiTrendSummary.dailySeries.length === 0) && (
                <span className="text-[11px] text-[#94a3b8]">
                  {t('admin.overview.noAiDataYet')}
                </span>
              )}
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('ai-stats')}
                className="text-[11px] font-semibold text-[#00ff66] hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{t('admin.overview.detailBtn')}</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 1-4: Ana KPI Özet Kartları */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#94a3b8]">
              {t('admin.overview.totalMembersLabel')}
            </span>
            <Users className="w-4 h-4 text-[#00ff66] shrink-0" />
          </div>
          <div>
            <p className="font-display text-3xl font-bold text-[#e2e8f0] tabular-nums">
              {analytics.memberCounts.totalUsers}
            </p>
            <p className="text-[11px] text-[#94a3b8] mt-1.5 tabular-nums">
              <span className="text-[#e2e8f0] font-medium">
                {analytics.memberCounts.regularMembers}
              </span>{' '}
              {t('admin.overview.membersWord')} ·{' '}
              <span className="text-[#38bdf8] font-medium">
                {analytics.memberCounts.trainers}
              </span>{' '}
              {t('admin.overview.trainersWord')} · {analytics.memberCounts.admins}{' '}
              {t('admin.overview.adminsWord')}
            </p>
          </div>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#94a3b8]">
              {t('admin.overview.activeMembershipsLabel')}
            </span>
            <Activity className="w-4 h-4 text-[#00ff66] shrink-0" />
          </div>
          <div>
            <div className="flex items-baseline gap-2.5">
              <p className="font-display text-3xl font-bold text-[#00ff66] tabular-nums">
                {analytics.membershipCounts.active}
              </p>
              <span className="text-xs font-semibold text-[#94a3b8] tabular-nums">
                {t('admin.overview.ofRecordsPct', {
                  total: analytics.membershipCounts.totalRecords,
                  pct: analytics.membershipCounts.activeRatePct,
                })}
              </span>
            </div>
            <p className="text-[11px] text-[#94a3b8] mt-1.5 tabular-nums">
              <span className="text-red-400 font-semibold">
                {t('admin.overview.expiredCount', {
                  count: analytics.membershipCounts.expired,
                })}
              </span>{' '}
              ·{' '}
              {t('admin.overview.frozenCount', {
                count: analytics.membershipCounts.frozen,
              })}{' '}
              ·{' '}
              <span className="text-amber-300 font-medium">
                {t('admin.overview.expiringSoonCount', {
                  count: analytics.membershipCounts.expiringSoon,
                })}
              </span>
            </p>
          </div>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#94a3b8]">
              {t('admin.overview.gymVisitsLabel')}
            </span>
            <CalendarDays className="w-4 h-4 text-[#38bdf8] shrink-0" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <p className="font-display text-3xl font-bold text-[#e2e8f0] tabular-nums">
                {analytics.visitStats.todayVisits}
              </p>
              <span className="text-xs font-medium text-[#38bdf8] tabular-nums">
                {t('admin.overview.todayAndMonthVisits', {
                  month: analytics.visitStats.monthVisits,
                })}
              </span>
            </div>
            <p className="text-[11px] text-[#94a3b8] mt-1.5 tabular-nums">
              {t('admin.overview.uniqueMonthlyAndAvg', {
                unique: analytics.visitStats.uniqueMonthlyVisitors,
                avg: analytics.visitStats.dailyAvgLast14,
              })}
            </p>
          </div>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#94a3b8]">
              {t('admin.overview.thisMonthRevLabel')}
            </span>
            <CreditCard className="w-4 h-4 text-[#00ff66] shrink-0" />
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#e2e8f0] tabular-nums">
              {formatCurrencyTry(analytics.revenueStats.currentMonthRevenueTry)}
            </p>
            <p className="text-[11px] text-[#94a3b8] mt-1.5 tabular-nums">
              {t('admin.overview.totalRevPrefix')}{' '}
              <span className="text-[#e2e8f0] font-medium">
                {formatCurrencyTry(analytics.revenueStats.totalRevenueTry)}
              </span>{' '}
              {t('admin.overview.txCountInline', {
                count: analytics.revenueStats.totalPaymentsCount,
              })}
              {analytics.revenueStats.monthDeltaPct !== null && (
                <>
                  {' '}
                  ·{' '}
                  <span
                    className={
                      analytics.revenueStats.monthDeltaPct >= 0
                        ? 'text-[#00ff66] font-semibold'
                        : 'text-red-400 font-semibold'
                    }
                  >
                    {analytics.revenueStats.monthDeltaPct >= 0 ? '+' : ''}%
                    {analytics.revenueStats.monthDeltaPct}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Üyelik Durum Dağılımı Şeridi */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0]">
              {t('admin.overview.statusSummaryTitle')}
            </h3>
            <p className="text-[11px] text-[#94a3b8]">
              {t('admin.overview.statusSummaryDesc')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#94a3b8] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00ff66]" />
              {t('admin.overview.statusActiveColon')}{' '}
              <strong className="text-[#e2e8f0]">
                {analytics.membershipCounts.active}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-400" />
              {t('admin.overview.statusExpiredColon')}{' '}
              <strong className="text-[#e2e8f0]">
                {analytics.membershipCounts.expired}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              {t('admin.overview.statusFrozenColon')}{' '}
              <strong className="text-[#e2e8f0]">
                {analytics.membershipCounts.frozen}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
              {t('admin.overview.statusNoPkgColon')}{' '}
              <strong className="text-[#e2e8f0]">
                {analytics.membershipCounts.noMembershipUsers}
              </strong>
            </span>
          </div>
        </div>

        <div className="h-2.5 rounded-full bg-[#121416] overflow-hidden flex">
          {analytics.membershipCounts.totalRecords === 0 ? (
            <div className="w-full h-full bg-white/[0.06]" />
          ) : (
            <>
              {analytics.membershipCounts.active > 0 && (
                <div
                  className="h-full bg-[#00ff66]"
                  style={{
                    width: `${
                      (analytics.membershipCounts.active /
                        analytics.membershipCounts.totalRecords) *
                      100
                    }%`,
                  }}
                />
              )}
              {analytics.membershipCounts.expired > 0 && (
                <div
                  className="h-full bg-red-400"
                  style={{
                    width: `${
                      (analytics.membershipCounts.expired /
                        analytics.membershipCounts.totalRecords) *
                      100
                    }%`,
                  }}
                />
              )}
              {analytics.membershipCounts.frozen > 0 && (
                <div
                  className="h-full bg-amber-400"
                  style={{
                    width: `${
                      (analytics.membershipCounts.frozen /
                        analytics.membershipCounts.totalRecords) *
                      100
                    }%`,
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
