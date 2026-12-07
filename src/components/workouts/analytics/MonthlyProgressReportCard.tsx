import React from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, Download, FileText, Flame, TrendingUp } from 'lucide-react';
import {
  formatFullMonthLabel,
  type MonthlyProgressReport,
} from '../../../utils/progressAnalytics';

interface MonthlyProgressReportCardProps {
  monthlyReport: MonthlyProgressReport;
  recentMonths: string[];
  selectedMonthKey: string;
  setSelectedMonthKey: (key: string) => void;
  onExportMonthlyCsv: () => void;
}

export default function MonthlyProgressReportCard({
  monthlyReport,
  recentMonths,
  selectedMonthKey,
  setSelectedMonthKey,
  onExportMonthlyCsv,
}: MonthlyProgressReportCardProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';

  return (
    <div className="bg-[#1a1d20] border border-[#00ff66]/25 rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <span className="text-xs font-medium text-[#00ff66] block mb-1">
            {t('workouts.analytics.reportEyebrow')}
          </span>
          <h3 className="text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#00ff66]" />
            <span>{t('workouts.analytics.reportTitle')}</span>
          </h3>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            {t('workouts.analytics.reportSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
            <select
              aria-label={t('workouts.analytics.selectMonthAria')}
              value={selectedMonthKey}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[#e2e8f0] focus:outline-none cursor-pointer"
            >
              {recentMonths.map((mk) => (
                <option key={mk} value={mk} className="bg-[#121416]">
                  {formatFullMonthLabel(mk, locale)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onExportMonthlyCsv}
            className="px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('workouts.analytics.downloadCsvBtn')}</span>
          </button>
        </div>
      </div>

      {/* Rapor KPI Izgarası */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg bg-[#121416] border border-white/[0.06] p-4 space-y-1">
          <span className="text-[11px] text-[#94a3b8] block">
            {t('workouts.analytics.kpiActualTarget')}
          </span>
          <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
            {monthlyReport.sessionsCount} / {monthlyReport.targetSessions}
          </p>
          <span className="text-xs text-[#00ff66] font-semibold tabular-nums block">
            {t('workouts.analytics.kpiTargetCompliance', {
              pct: monthlyReport.completionPct,
            })}
          </span>
        </div>

        <div className="rounded-lg bg-[#121416] border border-white/[0.06] p-4 space-y-1">
          <span className="text-[11px] text-[#94a3b8] block">
            {t('workouts.analytics.kpiVsPrevMonth')}
          </span>
          <p
            className={`font-display text-2xl font-bold tabular-nums ${
              monthlyReport.sessionDelta >= 0
                ? 'text-[#00ff66]'
                : 'text-amber-400'
            }`}
          >
            {t('workouts.analytics.kpiSessionsDelta', {
              sign: monthlyReport.sessionDelta >= 0 ? '+' : '',
              count: monthlyReport.sessionDelta,
            })}
          </p>
          <span className="text-xs text-[#94a3b8] tabular-nums block">
            {t('workouts.analytics.kpiPrevMonthCount', {
              count: monthlyReport.prevSessionsCount,
            })}
          </span>
        </div>

        <div className="rounded-lg bg-[#121416] border border-white/[0.06] p-4 space-y-1">
          <span className="text-[11px] text-[#94a3b8] block">
            {t('workouts.analytics.kpiTotalVolume')}
          </span>
          <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
            {monthlyReport.totalVolumeKg.toLocaleString(locale)} kg
          </p>
          <span className="text-xs text-[#94a3b8] tabular-nums block">
            {t('workouts.charts.setsMinutes', {
              sets: monthlyReport.totalSets,
              minutes: monthlyReport.totalMinutes,
            })}
          </span>
        </div>

        <div className="rounded-lg bg-[#121416] border border-white/[0.06] p-4 space-y-1">
          <span className="text-[11px] text-[#94a3b8] block">
            {t('workouts.analytics.kpiMonthlyWeightDelta')}
          </span>
          <p className="font-display text-2xl font-bold text-[#38bdf8] tabular-nums">
            {monthlyReport.weightDeltaKg !== null
              ? `${monthlyReport.weightDeltaKg > 0 ? '+' : ''}${monthlyReport.weightDeltaKg} kg`
              : monthlyReport.weightEnd !== null
              ? `${monthlyReport.weightEnd} kg`
              : '—'}
          </p>
          <span className="text-xs text-[#94a3b8] tabular-nums block">
            {monthlyReport.weightStart !== null &&
            monthlyReport.weightEnd !== null
              ? `${monthlyReport.weightStart} kg → ${monthlyReport.weightEnd} kg`
              : t('workouts.analytics.noMeasurementsMonth')}
          </span>
        </div>
      </div>

      {/* Rapor Öne Çıkan Değerlendirmeler */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.topMuscleTitle')}
            </span>
            <p className="text-sm font-bold text-[#e2e8f0]">
              {monthlyReport.topMuscleGroup
                ? t(`common.muscles.${monthlyReport.topMuscleGroup}`, {
                    defaultValue: monthlyReport.topMuscleGroup,
                  })
                : t('workouts.analytics.noLogsMonth')}
            </p>
          </div>
          <Flame className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>

        <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.bestGainTitle')}
            </span>
            <p className="text-sm font-bold text-[#e2e8f0] tabular-nums">
              {monthlyReport.bestStrengthGain
                ? `${t(
                    `common.muscles.${monthlyReport.bestStrengthGain.muscleGroup}`,
                    {
                      defaultValue:
                        monthlyReport.bestStrengthGain.muscleGroup,
                    }
                  )}: ${monthlyReport.bestStrengthGain.fromKg} kg → ${
                    monthlyReport.bestStrengthGain.toKg
                  } kg (${
                    monthlyReport.bestStrengthGain.deltaKg >= 0 ? '+' : ''
                  }${monthlyReport.bestStrengthGain.deltaKg} kg)`
                : t('workouts.analytics.needTwoLogsGain')}
            </p>
          </div>
          <TrendingUp className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>
      </div>
    </div>
  );
}
