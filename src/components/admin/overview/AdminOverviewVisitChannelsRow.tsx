import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react';
import type { AdminOverviewAnalytics } from '../../../utils/adminAnalytics';
import { formatCurrencyTry } from '../../../utils/membershipHelpers';
import { VisitSvgChart } from './AdminOverviewCharts';

interface AdminOverviewVisitChannelsRowProps {
  analytics: AdminOverviewAnalytics;
}

export default function AdminOverviewVisitChannelsRow({
  analytics,
}: AdminOverviewVisitChannelsRowProps) {
  const { t } = useTranslation();
  const [visitRange, setVisitRange] = useState<'daily' | 'monthly'>('daily');
  const [hoveredVisitIdx, setHoveredVisitIdx] = useState<number | null>(null);

  const visitPoints =
    visitRange === 'daily'
      ? analytics.visitStats.dailySeries
      : analytics.visitStats.monthlySeries;

  const activeVisitIdx =
    hoveredVisitIdx !== null && hoveredVisitIdx < visitPoints.length
      ? hoveredVisitIdx
      : visitPoints.length > 0
      ? visitPoints.length - 1
      : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#38bdf8]" />
              <span>{t('admin.visitsChartTitle')}</span>
            </h3>
            <p className="text-[11px] text-[#94a3b8] mt-0.5 tabular-nums">
              {t('admin.overview.visitsSummary', {
                total: analytics.visitStats.totalVisits,
                qr: analytics.visitStats.qrScanCount,
                manual: analytics.visitStats.manualEntryCount,
              })}
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-[#121416] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => {
                setVisitRange('daily');
                setHoveredVisitIdx(null);
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                visitRange === 'daily'
                  ? 'bg-[#38bdf8] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('admin.last14Days')}
            </button>
            <button
              type="button"
              onClick={() => {
                setVisitRange('monthly');
                setHoveredVisitIdx(null);
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                visitRange === 'monthly'
                  ? 'bg-[#38bdf8] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('admin.last6Months')}
            </button>
          </div>
        </div>

        <VisitSvgChart
          points={visitPoints}
          activeIdx={activeVisitIdx}
          onHover={setHoveredVisitIdx}
        />
      </div>

      <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-[#e2e8f0] mb-3">
            {t('admin.paymentMethodsTitle')}
          </h3>
          {analytics.revenueStats.totalPaymentsCount === 0 ? (
            <p className="text-xs text-[#94a3b8] py-4">
              {t('admin.noPaymentsYet')}
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.revenueStats.paymentMethods.map((m) => (
                <div key={m.method} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#e2e8f0]">
                      {t(`admin.memberships.paymentMethods.${m.method}`, {
                        defaultValue: m.method,
                      })}
                    </span>
                    <span className="text-[#94a3b8] tabular-nums">
                      {t('admin.overview.methodTxCount', { count: m.count })}{' '}
                      <strong className="text-[#e2e8f0]">
                        {formatCurrencyTry(m.revenueTry)}
                      </strong>{' '}
                      (%{m.pct})
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#121416] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#00ff66]"
                      style={{
                        width: `${Math.max(m.count > 0 ? 4 : 0, m.pct)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-white/[0.08] pt-4">
          <h3 className="text-sm font-semibold text-[#e2e8f0] mb-3">
            {t('admin.packageBreakdownTitle')}
          </h3>
          <div className="space-y-2.5">
            {analytics.revenueStats.packageBreakdown.map((pkg) => (
              <div
                key={pkg.packageId}
                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/[0.04] last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#e2e8f0] truncate">
                    {pkg.packageName}
                  </p>
                  <p className="text-[11px] text-[#94a3b8] tabular-nums">
                    {t('admin.overview.pkgActiveAndPayments', {
                      active: pkg.activeMembers,
                      payments: pkg.paymentCount,
                    })}
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <p className="font-semibold text-[#00ff66]">
                    {formatCurrencyTry(pkg.revenueTry)}
                  </p>
                  <p className="text-[11px] text-[#94a3b8]">%{pkg.pct}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
