import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
} from 'lucide-react';
import type {
  AdminDateRangeFilter,
  AdminDateRangePreset,
  AdminOverviewAnalytics,
} from '../../utils/adminAnalytics';
import type { AdminTabType, AdminUserOption } from '../../hooks/useAdminPanelData';
import type {
  GymCheckInDoc,
  MembershipPaymentDoc,
  UserMembershipDoc,
} from '../../types/fitness';
import { exportRowsToCsv } from '../../utils/csvExport';
import {
  exportAdminExcelWorkbook,
  exportAdminPdfReport,
} from '../../utils/reportExport';
import AnalyticsDateRangePicker from '../common/AnalyticsDateRangePicker';
import { LoadingSkeleton } from '../common/StateFeedback';
import AdminOverviewKpiStrip from './overview/AdminOverviewKpiStrip';
import AdminOverviewGrowthRevenueRow from './overview/AdminOverviewGrowthRevenueRow';
import AdminOverviewVisitChannelsRow from './overview/AdminOverviewVisitChannelsRow';
import AdminOverviewRankingsRow, {
  type ProgramSortMode,
} from './overview/AdminOverviewRankingsRow';

const ADMIN_DATE_PRESETS: AdminDateRangePreset[] = [
  '7d',
  '14d',
  '30d',
  '3m',
  '6m',
  'all',
  'custom',
];

interface AdminOverviewStatsTabProps {
  analytics: AdminOverviewAnalytics;
  dateRange?: AdminDateRangeFilter;
  onDateRangeChange?: (next: AdminDateRangeFilter) => void;
  loading: boolean;
  lastSyncAt?: string;
  onRefreshAnalytics?: () => Promise<void>;
  registeredUsers?: AdminUserOption[];
  memberships?: UserMembershipDoc[];
  payments?: MembershipPaymentDoc[];
  checkIns?: GymCheckInDoc[];
  adminName?: string;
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

export default function AdminOverviewStatsTab({
  analytics,
  dateRange,
  onDateRangeChange,
  loading,
  lastSyncAt,
  onRefreshAnalytics,
  registeredUsers = [],
  memberships = [],
  payments = [],
  checkIns = [],
  adminName,
  pendingApprovalsSummary,
  aiTrendSummary,
  onNavigateTab,
}: AdminOverviewStatsTabProps) {
  const { t } = useTranslation();
  const resolvedAdminName =
    adminName && adminName !== 'Yönetici' ? adminName : t('nav.roleAdmin');
  const [programSort, setProgramSort] = useState<ProgramSortMode>('combined');
  const effectiveDateRange: AdminDateRangeFilter = dateRange || {
    preset: analytics.appliedDateRange?.preset || '6m',
    startDate: analytics.appliedDateRange?.startDate || undefined,
    endDate: analytics.appliedDateRange?.endDate || undefined,
  };
  const isCustomWindowActive =
    effectiveDateRange.preset !== '6m' ||
    Boolean(effectiveDateRange.startDate || effectiveDateRange.endDate);
  const revPoints = analytics.revenueStats.monthlySeries;

  const sortedTopPrograms = useMemo(() => {
    const copy = [...analytics.topPrograms];
    if (programSort === 'sessions') {
      copy.sort(
        (a, b) =>
          b.completedSessions - a.completedSessions || b.score - a.score
      );
    } else if (programSort === 'likes') {
      copy.sort(
        (a, b) => b.communityLikes - a.communityLikes || b.score - a.score
      );
    } else if (programSort === 'trainer') {
      copy.sort(
        (a, b) =>
          b.trainerAssignedCount - a.trainerAssignedCount || b.score - a.score
      );
    } else {
      copy.sort((a, b) => b.score - a.score);
    }
    return copy.slice(0, 8);
  }, [analytics.topPrograms, programSort]);

  const maxProgramMetric = useMemo(() => {
    if (sortedTopPrograms.length === 0) return 1;
    const vals = sortedTopPrograms.map((p) => {
      if (programSort === 'sessions') return p.completedSessions;
      if (programSort === 'likes') return p.communityLikes;
      if (programSort === 'trainer') return p.trainerAssignedCount;
      return p.score;
    });
    return Math.max(1, ...vals);
  }, [sortedTopPrograms, programSort]);

  const topEquipmentList = useMemo(
    () => analytics.topEquipment.slice(0, 8),
    [analytics.topEquipment]
  );

  const maxEquipmentScore = useMemo(() => {
    if (topEquipmentList.length === 0) return 1;
    return Math.max(1, ...topEquipmentList.map((e) => e.totalScore));
  }, [topEquipmentList]);

  const handleExportExecutiveCsv = () => {
    const csvHeaders = t('admin.overview.csvHeaders', {
      returnObjects: true,
    }) as string[];
    const rows: Array<Array<unknown>> = [
      [
        t('admin.overview.csvCatKpi'),
        t('admin.overview.csvTotalRegisteredUsers'),
        analytics.memberCounts.totalUsers,
        t('admin.overview.csvRoleDist'),
        t('admin.overview.csvRoleDistVal', {
          members: analytics.memberCounts.regularMembers,
          trainers: analytics.memberCounts.trainers,
          admins: analytics.memberCounts.admins,
        }),
      ],
      [
        t('admin.overview.csvCatKpi'),
        t('admin.overview.csvActiveMembership'),
        analytics.membershipCounts.active,
        t('admin.overview.csvActiveRate'),
        `%${analytics.membershipCounts.activeRatePct}`,
      ],
      [
        t('admin.overview.csvCatKpi'),
        t('admin.overview.csvExpiredMembership'),
        analytics.membershipCounts.expired,
        t('admin.overview.csvFrozenExpiring'),
        t('admin.overview.csvFrozenExpiringVal', {
          frozen: analytics.membershipCounts.frozen,
          expiring: analytics.membershipCounts.expiringSoon,
        }),
      ],
      [
        t('admin.overview.csvCatKpi'),
        t('admin.overview.csvTodayVisits'),
        analytics.visitStats.todayVisits,
        t('admin.overview.csvMonthVisits'),
        t('admin.overview.csvMonthVisitsVal', {
          visits: analytics.visitStats.monthVisits,
          unique: analytics.visitStats.uniqueMonthlyVisitors,
        }),
      ],
      [
        t('admin.overview.csvCatKpi'),
        t('admin.overview.csvMonthRev'),
        analytics.revenueStats.currentMonthRevenueTry,
        t('admin.overview.csvTotalRev'),
        analytics.revenueStats.totalRevenueTry,
      ],
      [
        t('admin.overview.csvCatKpi'),
        t('admin.overview.csvNewToday'),
        analytics.registrationStats.newTodayUsers,
        t('admin.overview.csvMonthLast30'),
        t('admin.overview.csvMonthLast30Val', {
          month: analytics.registrationStats.newThisMonthUsers,
          last30: analytics.registrationStats.newLast30DaysUsers,
        }),
      ],
      ...(pendingApprovalsSummary
        ? [
            [
              t('admin.overview.csvCatKpi'),
              t('admin.overview.csvPendingMod'),
              pendingApprovalsSummary.totalPending,
              t('admin.overview.csvBreakdown'),
              t('admin.overview.csvPendingBreakdownVal', {
                routines: pendingApprovalsSummary.pendingRoutines,
                appointments: pendingApprovalsSummary.pendingAppointments,
                reports: pendingApprovalsSummary.openReports,
              }),
            ],
          ]
        : []),
      ...(aiTrendSummary
        ? [
            [
              t('admin.overview.csvCatKpi'),
              t('admin.overview.csvAiUsage'),
              aiTrendSummary.todayRequests,
              t('admin.overview.csvLast7DaysTotal'),
              t('admin.overview.csvLast7DaysVal', {
                count: aiTrendSummary.last7DaysRequests,
              }),
            ],
          ]
        : []),
      ...revPoints.map((m) => [
        t('admin.overview.csvCatMonthlyRev'),
        m.label,
        m.revenueTry,
        t('admin.overview.csvRevTxCount', { count: m.txCount }),
        t('admin.overview.csvRevBreakdownVal', {
          newCount: m.newCount,
          newRev: m.newRevenueTry,
          renCount: m.renewalCount,
          renRev: m.renewalRevenueTry,
        }),
      ]),
      ...sortedTopPrograms.map((p, idx) => [
        t('admin.overview.csvCatTopProg'),
        `#${idx + 1} ${p.title}`,
        p.completedSessions,
        t('admin.overview.csvProgSetsMin', {
          sets: p.totalSets,
          minutes: p.totalMinutes,
        }),
        t('admin.overview.csvProgLikesTrainer', {
          likes: p.communityLikes,
          trainer: p.trainerAssignedCount,
        }),
      ]),
      ...topEquipmentList.map((eq, idx) => [
        t('admin.overview.csvCatTopEq'),
        `#${idx + 1} ${eq.name}`,
        eq.totalScore,
        eq.zone,
        t('admin.overview.csvEqMetrics', {
          fav: eq.favoriteCount,
          prog: eq.routineMentions + eq.trainerMentions,
        }),
      ]),
    ];

    exportRowsToCsv(
      `akin-fitness-yonetici-istatistikleri-${analytics.todayDateStr}.csv`,
      csvHeaders,
      rows
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton
          variant="stats"
          count={4}
          label={t('admin.loadingStats')}
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <LoadingSkeleton
            variant="detail"
            count={1}
            label={t('admin.loadingCharts')}
          />
          <LoadingSkeleton
            variant="detail"
            count={1}
            label={t('admin.loadingMetrics')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#e2e8f0] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#00ff66]" />
            <span>{t('admin.overviewTitle')}</span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-1">
            {t('admin.overviewSubtitle')}
            {lastSyncAt ? ` ${t('admin.lastSync', { time: lastSyncAt })}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {onRefreshAnalytics && (
            <button
              type="button"
              onClick={() => void onRefreshAnalytics()}
              className="min-h-[38px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('common.refresh')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportAdminExcelWorkbook({
                analytics,
                registeredUsers,
                memberships,
                payments,
                checkIns,
                adminName: resolvedAdminName,
              })
            }
            className="min-h-[38px] px-3 py-2 rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{t('admin.overview.excelBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportAdminPdfReport({
                analytics,
                registeredUsers,
                memberships,
                payments,
                checkIns,
                adminName: resolvedAdminName,
              })
            }
            className="min-h-[38px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] hover:border-[#38bdf8] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>{t('admin.overview.pdfBtn')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportExecutiveCsv}
            className="min-h-[38px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('admin.overview.csvBtn')}</span>
          </button>
        </div>
      </div>

      {onDateRangeChange && (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-[#e2e8f0]">
              {t('admin.overview.dateRangeLabel')}
            </span>
            <AnalyticsDateRangePicker<AdminDateRangePreset>
              value={effectiveDateRange}
              onChange={(next) =>
                onDateRangeChange({
                  preset: next.preset || '6m',
                  startDate: next.startDate,
                  endDate: next.endDate,
                })
              }
              presets={ADMIN_DATE_PRESETS}
              compact
              idPrefix="admin-overview-range"
            />
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#94a3b8] tabular-nums">
            {analytics.appliedDateRange?.startDate &&
            analytics.appliedDateRange?.endDate ? (
              <span>
                {t('admin.overview.activeWindowSummary', {
                  start: analytics.appliedDateRange.startDate,
                  end: analytics.appliedDateRange.endDate,
                })}
              </span>
            ) : (
              <span>{t('admin.overview.allWindowSummary')}</span>
            )}
            {isCustomWindowActive && (
              <button
                type="button"
                onClick={() => onDateRangeChange({ preset: '6m' })}
                className="text-[#00ff66] hover:underline font-semibold cursor-pointer"
              >
                {t('admin.overview.resetDateRange')}
              </button>
            )}
          </div>
        </div>
      )}

      <AdminOverviewKpiStrip
        analytics={analytics}
        pendingApprovalsSummary={pendingApprovalsSummary}
        aiTrendSummary={aiTrendSummary}
        onNavigateTab={onNavigateTab}
      />

      <AdminOverviewGrowthRevenueRow analytics={analytics} />

      <AdminOverviewVisitChannelsRow analytics={analytics} />

      <AdminOverviewRankingsRow
        programSort={programSort}
        setProgramSort={setProgramSort}
        sortedTopPrograms={sortedTopPrograms}
        maxProgramMetric={maxProgramMetric}
        topEquipmentList={topEquipmentList}
        maxEquipmentScore={maxEquipmentScore}
      />
    </div>
  );
}
