import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TrendingUp, UserPlus } from 'lucide-react';
import type { AdminOverviewAnalytics } from '../../../utils/adminAnalytics';
import { formatCurrencyTry } from '../../../utils/membershipHelpers';
import {
  MonthlyRevenueSvgChart,
  RegistrationSvgChart,
} from './AdminOverviewCharts';

interface AdminOverviewGrowthRevenueRowProps {
  analytics: AdminOverviewAnalytics;
}

export default function AdminOverviewGrowthRevenueRow({
  analytics,
}: AdminOverviewGrowthRevenueRowProps) {
  const { t } = useTranslation();
  const [registrationRange, setRegistrationRange] = useState<
    'monthly' | 'daily'
  >('monthly');
  const [hoveredRegIdx, setHoveredRegIdx] = useState<number | null>(null);
  const [hoveredRevIdx, setHoveredRevIdx] = useState<number | null>(null);

  const regPoints =
    registrationRange === 'monthly'
      ? analytics.registrationStats.monthlySeries
      : analytics.registrationStats.dailySeries;

  const activeRegIdx =
    hoveredRegIdx !== null && hoveredRegIdx < regPoints.length
      ? hoveredRegIdx
      : regPoints.length > 0
      ? regPoints.length - 1
      : null;

  const revPoints = analytics.revenueStats.monthlySeries;
  const activeRevIdx =
    hoveredRevIdx !== null && hoveredRevIdx < revPoints.length
      ? hoveredRevIdx
      : revPoints.length > 0
      ? revPoints.length - 1
      : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#00ff66]" />
              <span>{t('admin.regChartTitle')}</span>
            </h3>
            <p className="text-[11px] text-[#94a3b8] mt-0.5 tabular-nums">
              {t('admin.overview.regMonthSummary', {
                users: analytics.registrationStats.newThisMonthUsers,
                memberships:
                  analytics.registrationStats.newThisMonthMemberships,
              })}
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-[#121416] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => {
                setRegistrationRange('monthly');
                setHoveredRegIdx(null);
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                registrationRange === 'monthly'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('admin.last6Months')}
            </button>
            <button
              type="button"
              onClick={() => {
                setRegistrationRange('daily');
                setHoveredRegIdx(null);
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                registrationRange === 'daily'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('admin.last14Days')}
            </button>
          </div>
        </div>

        <RegistrationSvgChart
          points={regPoints}
          activeIdx={activeRegIdx}
          onHover={setHoveredRegIdx}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00ff66]" />
              {t('admin.overview.legendNewUsers')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#38bdf8]" />
              {t('admin.overview.legendFirstMembership')}
            </span>
          </div>
          {analytics.registrationStats.inferredLegacyUsers > 0 && (
            <span className="tabular-nums">
              {t('admin.overview.legacyInferred', {
                count: analytics.registrationStats.inferredLegacyUsers,
              })}
            </span>
          )}
        </div>
      </div>

      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#00ff66]" />
              <span>{t('admin.revChartTitle')}</span>
            </h3>
            <p className="text-[11px] text-[#94a3b8] mt-0.5 tabular-nums">
              {t('admin.overview.avgTicketPrefix')}{' '}
              <strong className="text-[#e2e8f0]">
                {formatCurrencyTry(analytics.revenueStats.avgTicketTry)}
              </strong>{' '}
              · {t('admin.overview.newShort')}{' '}
              {formatCurrencyTry(
                analytics.revenueStats.newMembershipRevenueTry
              )}{' '}
              · {t('admin.overview.renewalShort')}{' '}
              {formatCurrencyTry(analytics.revenueStats.renewalRevenueTry)}
            </p>
          </div>
        </div>

        <MonthlyRevenueSvgChart
          points={revPoints}
          activeIdx={activeRevIdx}
          onHover={setHoveredRevIdx}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00ff66]" />
              {t('admin.overview.legendNewRev')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#38bdf8]" />
              {t('admin.overview.legendRenewalRev')}
            </span>
          </div>
          <span className="tabular-nums">
            {t('admin.overview.totalApprovedPayments', {
              count: analytics.revenueStats.totalPaymentsCount,
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
