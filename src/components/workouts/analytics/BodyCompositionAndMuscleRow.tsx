import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dumbbell, Plus, RefreshCw, Scale, Trash2, WifiOff } from 'lucide-react';
import type { WeightLogDoc } from '../../../types/fitness';
import { getTodayDateString } from '../../../hooks/useWorkoutLogs';
import type { NewWeightLogInput } from '../../../hooks/useWeightLogs';
import { formatTurkishDate } from '../../../utils/membershipHelpers';
import type {
  DateRangeFilterInput,
  buildBodyFatSeries,
  buildBodyWeightSeries,
  buildMuscleGroupDistribution,
  computeBmiStats,
} from '../../../utils/progressAnalytics';
import AnalyticsDateRangePicker from '../../common/AnalyticsDateRangePicker';
import {
  MuscleDistributionDonut,
  SvgTrendLineChart,
  type TrendPointItem,
} from '../ProgressCharts';

interface BodyCompositionAndMuscleRowProps {
  weightLogs: WeightLogDoc[];
  weightLoading: boolean;
  weightSaving: boolean;
  weightDeletingId: string | null;
  pendingWeightSyncCount?: number;
  weightError: string;
  profileWeightKg?: number;
  profileHeightCm?: number;
  weightDateRange: DateRangeFilterInput;
  setWeightDateRange: (range: DateRangeFilterInput) => void;
  muscleDateRange: DateRangeFilterInput;
  setMuscleDateRange: (range: DateRangeFilterInput) => void;
  bodyWeightSeries: ReturnType<typeof buildBodyWeightSeries>;
  bodyFatSeries: ReturnType<typeof buildBodyFatSeries>;
  bodyStats: ReturnType<typeof computeBmiStats>;
  bodyWeightChartPoints: TrendPointItem[];
  bodyFatChartPoints: TrendPointItem[];
  muscleDistribution: ReturnType<typeof buildMuscleGroupDistribution>;
  onAddWeightLog: (input: NewWeightLogInput) => Promise<boolean>;
  onDeleteWeightLog: (logId: string) => Promise<void>;
  onSyncPendingWeight?: () => Promise<number>;
}

export default function BodyCompositionAndMuscleRow({
  weightLogs,
  weightLoading,
  weightSaving,
  weightDeletingId,
  pendingWeightSyncCount = 0,
  weightError,
  profileWeightKg,
  profileHeightCm,
  weightDateRange,
  setWeightDateRange,
  muscleDateRange,
  setMuscleDateRange,
  bodyWeightSeries,
  bodyFatSeries,
  bodyStats,
  bodyWeightChartPoints,
  bodyFatChartPoints,
  muscleDistribution,
  onAddWeightLog,
  onDeleteWeightLog,
  onSyncPendingWeight,
}: BodyCompositionAndMuscleRowProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';

  const [bodyMetricTab, setBodyMetricTab] = useState<'weight' | 'bodyfat'>(
    'weight'
  );
  const [showWeightForm, setShowWeightForm] = useState(false);
  const [weightInput, setWeightInput] = useState<string>(
    profileWeightKg && profileWeightKg >= 20 ? String(profileWeightKg) : '72'
  );
  const [bodyFatInput, setBodyFatInput] = useState<string>('');
  const [waistInput, setWaistInput] = useState<string>('');
  const [chestInput, setChestInput] = useState<string>('');
  const [armInput, setArmInput] = useState<string>('');
  const [weightDateInput, setWeightDateInput] = useState<string>(
    getTodayDateString()
  );
  const [weightNotesInput, setWeightNotesInput] = useState('');
  const [weightSuccessMsg, setWeightSuccessMsg] = useState('');

  const handleWeightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWeightSuccessMsg('');
    const parsed = Number(weightInput);
    const ok = await onAddWeightLog({
      weightKg: parsed,
      bodyFatPct: bodyFatInput.trim() ? Number(bodyFatInput) : undefined,
      waistCm: waistInput.trim() ? Number(waistInput) : undefined,
      chestCm: chestInput.trim() ? Number(chestInput) : undefined,
      armCm: armInput.trim() ? Number(armInput) : undefined,
      recordedDate: weightDateInput,
      notes: weightNotesInput,
    });
    if (ok) {
      setWeightSuccessMsg(t('workouts.analytics.bodySaved'));
      setBodyFatInput('');
      setWaistInput('');
      setChestInput('');
      setArmInput('');
      setWeightNotesInput('');
      setShowWeightForm(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Vücut Kompozisyonu & Kilo Değişim Grafiği */}
      <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[#38bdf8] block mb-1">
              {t('workouts.analytics.bodyEyebrow')}
            </span>
            <h3 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#38bdf8]" />
              <span>{t('workouts.analytics.bodyTitle')}</span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#121416] border border-white/[0.08] p-0.5">
              <button
                type="button"
                onClick={() => setBodyMetricTab('weight')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  bodyMetricTab === 'weight'
                    ? 'bg-[#38bdf8] text-[#121416]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {t('workouts.analytics.tabWeightKg')}
              </button>
              <button
                type="button"
                onClick={() => setBodyMetricTab('bodyfat')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  bodyMetricTab === 'bodyfat'
                    ? 'bg-[#a78bfa] text-[#121416]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {t('workouts.analytics.tabFatPct')}
              </button>
            </div>

            <AnalyticsDateRangePicker
              value={weightDateRange}
              onChange={setWeightDateRange}
              compact
              idPrefix="body-weight-range"
            />

            <button
              type="button"
              onClick={() => {
                setShowWeightForm((prev) => !prev);
                setWeightSuccessMsg('');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {showWeightForm
                  ? t('common.hide')
                  : t('workouts.analytics.addMeasurementBtn')}
              </span>
            </button>
          </div>
        </div>

        {/* BMI ve Son Vücut Ölçüleri Kart Şeridi */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3 py-2">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.bmiLabel')}
            </span>
            <span className="text-sm font-bold text-[#e2e8f0] tabular-nums">
              {bodyStats.bmi !== null ? `${bodyStats.bmi}` : '—'}
            </span>
            <span className="text-[11px] text-[#00ff66] block truncate">
              {bodyStats.bmiCategory
                ? t(`common.bmiCategories.${bodyStats.bmiCategory}`, {
                    defaultValue: bodyStats.bmiCategory,
                  })
                : profileHeightCm
                ? t('workouts.analytics.bmiNeedWeight')
                : t('workouts.analytics.bmiNeedHeight')}
            </span>
          </div>

          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3 py-2">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.idealRange')}
            </span>
            <span className="text-sm font-bold text-[#e2e8f0] tabular-nums">
              {bodyStats.healthyRangeLabel || '—'}
            </span>
            <span className="text-[11px] text-[#94a3b8] block tabular-nums">
              {profileHeightCm
                ? t('workouts.analytics.heightVal', { cm: profileHeightCm })
                : t('workouts.analytics.heightMissing')}
            </span>
          </div>

          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3 py-2">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.bodyFatLabel')}
            </span>
            <span className="text-sm font-bold text-[#a78bfa] tabular-nums">
              {bodyStats.latestBodyFatPct !== null
                ? i18n.language === 'en'
                  ? `${bodyStats.latestBodyFatPct}%`
                  : `%${bodyStats.latestBodyFatPct}`
                : '—'}
            </span>
            <span className="text-[11px] text-[#94a3b8] block tabular-nums">
              {bodyStats.bodyFatDeltaPct !== null
                ? `${bodyStats.bodyFatDeltaPct > 0 ? '+' : ''}${bodyStats.bodyFatDeltaPct}%`
                : t('common.optional')}
            </span>
          </div>

          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-3 py-2">
            <span className="text-[11px] text-[#94a3b8] block">
              {t('workouts.analytics.circumferenceLabel')}
            </span>
            <span className="text-xs font-bold text-[#e2e8f0] tabular-nums block">
              {bodyStats.latestWaistCm
                ? t('workouts.analytics.waistVal', {
                    cm: bodyStats.latestWaistCm,
                  })
                : t('workouts.analytics.waistEmpty')}
            </span>
            <span className="text-[11px] text-[#94a3b8] block tabular-nums truncate">
              {bodyStats.latestArmCm
                ? t('workouts.analytics.armVal', { cm: bodyStats.latestArmCm })
                : t('workouts.analytics.armEmpty')}{' '}
              ·{' '}
              {bodyStats.latestChestCm
                ? t('workouts.analytics.chestVal', {
                    cm: bodyStats.latestChestCm,
                  })
                : t('workouts.analytics.chestEmpty')}
            </span>
          </div>
        </div>

        {pendingWeightSyncCount > 0 && (
          <div
            role="status"
            className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200"
          >
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {t('offlineWorkout.weightPendingBanner', {
                  count: pendingWeightSyncCount,
                })}
              </span>
            </span>
            {onSyncPendingWeight && (
              <button
                type="button"
                onClick={() => void onSyncPendingWeight()}
                className="px-2.5 py-1 rounded-md bg-amber-400 text-[#121416] font-semibold text-[11px] hover:bg-amber-300 transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t('workouts.tracker.syncNow')}</span>
              </button>
            )}
          </div>
        )}

        {weightSuccessMsg && (
          <p className="text-xs font-medium text-[#00ff66]" role="status">
            {weightSuccessMsg}
          </p>
        )}

        {showWeightForm && (
          <form
            onSubmit={handleWeightSubmit}
            className="rounded-lg bg-[#121416] border border-[#38bdf8]/35 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="weight-kg-input"
                  className="block text-[11px] font-medium text-[#e2e8f0] mb-1"
                >
                  {t('workouts.analytics.weightInputLabel')}
                </label>
                <input
                  id="weight-kg-input"
                  type="number"
                  min={20}
                  max={400}
                  step={0.1}
                  required
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8] tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="weight-fat-input"
                  className="block text-[11px] font-medium text-[#e2e8f0] mb-1"
                >
                  {t('workouts.analytics.fatInputLabel')}
                </label>
                <input
                  id="weight-fat-input"
                  type="number"
                  min={3}
                  max={65}
                  step={0.1}
                  placeholder="17.5"
                  value={bodyFatInput}
                  onChange={(e) => setBodyFatInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#a78bfa] tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="weight-date-input"
                  className="block text-[11px] font-medium text-[#e2e8f0] mb-1"
                >
                  {t('workouts.analytics.dateInputLabel')}
                </label>
                <input
                  id="weight-date-input"
                  type="date"
                  required
                  value={weightDateInput}
                  onChange={(e) => setWeightDateInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8] tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="weight-waist-input"
                  className="block text-[11px] font-medium text-[#e2e8f0] mb-1"
                >
                  {t('workouts.analytics.waistInputLabel')}
                </label>
                <input
                  id="weight-waist-input"
                  type="number"
                  min={40}
                  max={220}
                  step={0.5}
                  placeholder="82"
                  value={waistInput}
                  onChange={(e) => setWaistInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#38bdf8] tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="weight-chest-input"
                  className="block text-[11px] font-medium text-[#e2e8f0] mb-1"
                >
                  {t('workouts.analytics.chestInputLabel')}
                </label>
                <input
                  id="weight-chest-input"
                  type="number"
                  min={50}
                  max={220}
                  step={0.5}
                  placeholder="102"
                  value={chestInput}
                  onChange={(e) => setChestInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#38bdf8] tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="weight-arm-input"
                  className="block text-[11px] font-medium text-[#e2e8f0] mb-1"
                >
                  {t('workouts.analytics.armInputLabel')}
                </label>
                <input
                  id="weight-arm-input"
                  type="number"
                  min={15}
                  max={80}
                  step={0.5}
                  placeholder="37"
                  value={armInput}
                  onChange={(e) => setArmInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#38bdf8] tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="weight-notes-input"
                  className="block text-[11px] font-medium text-[#e2e8f0] mb-1"
                >
                  {t('workouts.analytics.notesInputLabel')}
                </label>
                <input
                  id="weight-notes-input"
                  type="text"
                  maxLength={200}
                  value={weightNotesInput}
                  onChange={(e) => setWeightNotesInput(e.target.value)}
                  placeholder={t('workouts.analytics.notesInputPlaceholder')}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#38bdf8]"
                />
              </div>
            </div>

            {weightError && (
              <p className="text-xs text-amber-400" role="alert">
                {weightError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowWeightForm(false)}
                className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={weightSaving}
                className="px-4 py-1.5 rounded-lg bg-[#38bdf8] text-[#121416] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {weightSaving
                  ? t('common.saving')
                  : t('workouts.analytics.saveMeasurementBtn')}
              </button>
            </div>
          </form>
        )}

        {bodyMetricTab === 'weight' ? (
          bodyWeightSeries.points.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8] px-1 tabular-nums">
              <span>
                {t('workouts.analytics.firstLabel')}{' '}
                <strong className="text-[#e2e8f0]">
                  {bodyWeightSeries.startWeight} kg
                </strong>{' '}
                · {t('workouts.analytics.currentLabel')}{' '}
                <strong className="text-[#e2e8f0]">
                  {bodyWeightSeries.latestWeight} kg
                </strong>
              </span>
              <span
                className={`font-semibold ${
                  (bodyWeightSeries.deltaKg ?? 0) === 0
                    ? 'text-[#94a3b8]'
                    : (bodyWeightSeries.deltaKg ?? 0) < 0
                    ? 'text-[#00ff66]'
                    : 'text-[#38bdf8]'
                }`}
              >
                {t('workouts.analytics.changeLabel')}{' '}
                {(bodyWeightSeries.deltaKg ?? 0) > 0 ? '+' : ''}
                {bodyWeightSeries.deltaKg} kg (Min {bodyWeightSeries.minWeight}{' '}
                / Max {bodyWeightSeries.maxWeight} kg)
              </span>
            </div>
          ) : (
            profileWeightKg && (
              <div className="text-xs text-[#94a3b8] px-1 tabular-nums">
                {t('workouts.analytics.profileWeightPrefix')}{' '}
                <strong className="text-[#e2e8f0]">{profileWeightKg} kg</strong>
                {t('workouts.analytics.profileWeightSuffix')}
              </div>
            )
          )
        ) : bodyFatSeries.points.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8] px-1 tabular-nums">
            <span>
              {t('workouts.analytics.firstLabel')}{' '}
              <strong className="text-[#e2e8f0]">
                {i18n.language === 'en'
                  ? `${bodyFatSeries.startPct}%`
                  : `%${bodyFatSeries.startPct}`}
              </strong>{' '}
              · {t('workouts.analytics.currentLabel')}{' '}
              <strong className="text-[#a78bfa]">
                {i18n.language === 'en'
                  ? `${bodyFatSeries.latestPct}%`
                  : `%${bodyFatSeries.latestPct}`}
              </strong>
            </span>
            <span className="font-semibold text-[#a78bfa]">
              {t('workouts.analytics.changeLabel')}{' '}
              {(bodyFatSeries.deltaPct ?? 0) > 0 ? '+' : ''}
              {bodyFatSeries.deltaPct}%
            </span>
          </div>
        ) : null}

        {weightLoading ? (
          <p className="text-xs text-[#94a3b8] py-8 text-center">
            {t('workouts.analytics.loadingWeights')}
          </p>
        ) : bodyMetricTab === 'weight' ? (
          <SvgTrendLineChart
            points={bodyWeightChartPoints}
            unit="kg"
            strokeColor="#38bdf8"
            gradientId="body-weight-fill"
            emptyTitle={t('workouts.analytics.emptyWeightTitle')}
            emptyDescription={t('workouts.analytics.emptyWeightDesc')}
            actionLabel={t('workouts.analytics.emptyWeightAction')}
            onActionClick={() => setShowWeightForm(true)}
          />
        ) : (
          <SvgTrendLineChart
            points={bodyFatChartPoints}
            unit="%"
            strokeColor="#a78bfa"
            gradientId="body-fat-fill"
            emptyTitle={t('workouts.analytics.emptyFatTitle')}
            emptyDescription={t('workouts.analytics.emptyFatDesc')}
            actionLabel={t('workouts.analytics.emptyFatAction')}
            onActionClick={() => setShowWeightForm(true)}
          />
        )}

        {weightLogs.length > 0 && (
          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            <span className="text-[11px] font-medium text-[#94a3b8] block">
              {t('workouts.analytics.recentMeasurements', {
                count: weightLogs.length,
              })}
            </span>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {weightLogs.slice(0, 6).map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.06] text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-semibold text-[#e2e8f0] tabular-nums">
                      {w.weightKg} kg
                    </span>
                    {typeof w.bodyFatPct === 'number' && (
                      <span className="text-[#a78bfa] tabular-nums">
                        {t('workouts.analytics.fatInline', {
                          pct: w.bodyFatPct,
                        })}
                      </span>
                    )}
                    {typeof w.waistCm === 'number' && (
                      <span className="text-[#38bdf8] tabular-nums">
                        {t('workouts.analytics.waistInline', {
                          cm: w.waistCm,
                        })}
                      </span>
                    )}
                    <span className="text-[#94a3b8] tabular-nums">
                      · {formatTurkishDate(w.recordedDate, locale)}
                    </span>
                    {w.notes && (
                      <span className="text-[#94a3b8] truncate hidden sm:inline">
                        · {w.notes}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={weightDeletingId === w.id}
                    onClick={() => onDeleteWeightLog(w.id)}
                    aria-label={t('workouts.analytics.deleteMeasurementAria', {
                      date: w.recordedDate,
                    })}
                    className="p-1 text-[#94a3b8] hover:text-red-400 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Kas Gruplarına Göre Çalışma Dağılımı */}
      <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[#00ff66] block mb-1">
              {t('workouts.analytics.muscleEyebrow')}
            </span>
            <h3 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#00ff66]" />
              <span>{t('workouts.analytics.muscleTitle')}</span>
            </h3>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('workouts.analytics.muscleDesc')}
            </p>
          </div>
          <AnalyticsDateRangePicker
            value={muscleDateRange}
            onChange={setMuscleDateRange}
            presets={['1m', '3m', '6m', 'all', 'custom']}
            compact
            idPrefix="muscle-dist-range"
          />
        </div>

        <MuscleDistributionDonut
          items={muscleDistribution.items}
          totalSessions={muscleDistribution.totalSessions}
          totalSets={muscleDistribution.totalSets}
        />
      </div>
    </div>
  );
}
