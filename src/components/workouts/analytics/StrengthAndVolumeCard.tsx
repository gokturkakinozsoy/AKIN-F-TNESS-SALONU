import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, TrendingUp } from 'lucide-react';
import type { MuscleGroup } from '../../../types/fitness';
import {
  MUSCLE_GROUPS,
  type DateRangeFilterInput,
  type buildVolumeProgressionSeries,
  type buildWeightProgressionSeries,
} from '../../../utils/progressAnalytics';
import AnalyticsDateRangePicker from '../../common/AnalyticsDateRangePicker';
import { SvgTrendLineChart, type TrendPointItem } from '../ProgressCharts';

interface StrengthAndVolumeCardProps {
  progressionMetric: 'weight' | 'volume';
  setProgressionMetric: (mode: 'weight' | 'volume') => void;
  selectedMuscle: MuscleGroup | 'Tümü';
  setSelectedMuscle: (muscle: MuscleGroup | 'Tümü') => void;
  strengthDateRange: DateRangeFilterInput;
  setStrengthDateRange: (range: DateRangeFilterInput) => void;
  strengthSeries: ReturnType<typeof buildWeightProgressionSeries>;
  volumeSeries: ReturnType<typeof buildVolumeProgressionSeries>;
  strengthChartPoints: TrendPointItem[];
  volumeChartPoints: TrendPointItem[];
  onRequestAddWorkoutLog?: () => void;
}

export default function StrengthAndVolumeCard({
  progressionMetric,
  setProgressionMetric,
  selectedMuscle,
  setSelectedMuscle,
  strengthDateRange,
  setStrengthDateRange,
  strengthSeries,
  volumeSeries,
  strengthChartPoints,
  volumeChartPoints,
  onRequestAddWorkoutLog,
}: StrengthAndVolumeCardProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';

  const translatedMuscle =
    selectedMuscle === 'Tümü'
      ? ''
      : t(`common.muscles.${selectedMuscle}`, { defaultValue: selectedMuscle });

  const emptyTitle =
    selectedMuscle === 'Tümü'
      ? progressionMetric === 'weight'
        ? t('workouts.analytics.emptyStrengthAllWeight')
        : t('workouts.analytics.emptyStrengthAllVolume')
      : progressionMetric === 'weight'
      ? t('workouts.analytics.emptyStrengthMuscleWeight', {
          muscle: translatedMuscle,
        })
      : t('workouts.analytics.emptyStrengthMuscleVolume', {
          muscle: translatedMuscle,
        });

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-[#00ff66] block mb-1">
            {t('workouts.analytics.strengthEyebrow')}
          </span>
          <h3 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00ff66]" />
            <span>
              {progressionMetric === 'weight'
                ? t('workouts.analytics.strengthWeightTitle')
                : t('workouts.analytics.strengthVolumeTitle')}
            </span>
          </h3>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            {progressionMetric === 'weight'
              ? t('workouts.analytics.strengthWeightDesc')
              : t('workouts.analytics.strengthVolumeDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-lg bg-[#121416] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setProgressionMetric('weight')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                progressionMetric === 'weight'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('workouts.analytics.metricWeight')}
            </button>
            <button
              type="button"
              onClick={() => setProgressionMetric('volume')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                progressionMetric === 'volume'
                  ? 'bg-[#38bdf8] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('workouts.analytics.metricVolume')}
            </button>
          </div>

          <AnalyticsDateRangePicker
            value={strengthDateRange}
            onChange={setStrengthDateRange}
            idPrefix="strength-range"
          />
        </div>
      </div>

      {/* Kas Grubu Filtre Butonları */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedMuscle('Tümü')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
            selectedMuscle === 'Tümü'
              ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
              : 'bg-[#121416] border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0]'
          }`}
        >
          {t('common.all')}
        </button>
        {MUSCLE_GROUPS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSelectedMuscle(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              selectedMuscle === m.id
                ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                : 'bg-[#121416] border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: m.color }}
            />
            <span>{t(`common.muscles.${m.id}`, { defaultValue: m.label })}</span>
          </button>
        ))}
      </div>

      {progressionMetric === 'weight' && strengthSeries.points.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.startWeight')}
            </span>
            <span className="text-base font-bold text-[#e2e8f0] tabular-nums">
              {strengthSeries.startWeight} kg
            </span>
          </div>
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.latestSession')}
            </span>
            <span className="text-base font-bold text-[#e2e8f0] tabular-nums">
              {strengthSeries.latestWeight} kg
            </span>
          </div>
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.periodChange')}
            </span>
            <span
              className={`text-base font-bold tabular-nums inline-flex items-center gap-1 ${
                (strengthSeries.deltaKg ?? 0) >= 0
                  ? 'text-[#00ff66]'
                  : 'text-amber-400'
              }`}
            >
              {(strengthSeries.deltaKg ?? 0) >= 0 ? (
                <ArrowUpRight className="w-4 h-4" />
              ) : (
                <ArrowDownRight className="w-4 h-4" />
              )}
              {(strengthSeries.deltaKg ?? 0) >= 0 ? '+' : ''}
              {strengthSeries.deltaKg} kg (
              {(strengthSeries.deltaPct ?? 0) >= 0 ? '+' : ''}
              {strengthSeries.deltaPct}%)
            </span>
          </div>
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.peakPr')}
            </span>
            <span className="text-base font-bold text-[#00ff66] tabular-nums">
              {strengthSeries.maxWeight} kg
            </span>
          </div>
        </div>
      )}

      {progressionMetric === 'volume' && volumeSeries.points.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.periodTotalVolume')}
            </span>
            <span className="text-base font-bold text-[#38bdf8] tabular-nums">
              {volumeSeries.totalVolumeKg.toLocaleString(locale)} kg
            </span>
          </div>
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.avgSessionVolume')}
            </span>
            <span className="text-base font-bold text-[#e2e8f0] tabular-nums">
              {volumeSeries.avgSessionVolumeKg.toLocaleString(locale)} kg
            </span>
          </div>
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.volumeTrend')}
            </span>
            <span
              className={`text-base font-bold tabular-nums inline-flex items-center gap-1 ${
                (volumeSeries.deltaPct ?? 0) >= 0
                  ? 'text-[#00ff66]'
                  : 'text-amber-400'
              }`}
            >
              {volumeSeries.deltaPct !== null
                ? `${volumeSeries.deltaPct >= 0 ? '+' : ''}${volumeSeries.deltaPct}%`
                : t('workouts.analytics.singleRecord')}
            </span>
          </div>
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3.5 py-2.5">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.peakSessionPr')}
            </span>
            <span className="text-base font-bold text-[#00ff66] tabular-nums">
              {volumeSeries.peakSessionVolumeKg.toLocaleString(locale)} kg
            </span>
          </div>
        </div>
      )}

      <SvgTrendLineChart
        points={
          progressionMetric === 'weight'
            ? strengthChartPoints
            : volumeChartPoints
        }
        unit="kg"
        strokeColor={progressionMetric === 'weight' ? '#00ff66' : '#38bdf8'}
        gradientId={
          progressionMetric === 'weight'
            ? 'strength-progression-fill'
            : 'volume-progression-fill'
        }
        emptyTitle={emptyTitle}
        emptyDescription={t('workouts.analytics.emptyStrengthDesc')}
        actionLabel={
          onRequestAddWorkoutLog ? t('workouts.tracker.addLogBtn') : undefined
        }
        onActionClick={onRequestAddWorkoutLog}
      />
    </div>
  );
}
