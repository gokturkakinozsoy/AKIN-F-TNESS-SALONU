import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  MuscleGroup,
  WeightLogDoc,
  WorkoutLogDoc,
} from '../../types/fitness';
import type { NewWeightLogInput } from '../../hooks/useWeightLogs';
import { exportRowsToCsv } from '../../utils/csvExport';
import { getTurkeyDateStr } from '../../utils/membershipHelpers';
import {
  buildBodyFatSeries,
  buildBodyWeightSeries,
  buildMonthlyProgressReport,
  buildMonthlyWorkoutCounts,
  buildMuscleGroupDistribution,
  buildPersonalRecords,
  buildVolumeProgressionSeries,
  buildWeeklyWorkoutCounts,
  buildWeightProgressionSeries,
  computeBmiStats,
  computeWorkoutBadges,
  formatFullMonthLabel,
  getRecentMonthKeys,
  type DateRangeFilterInput,
} from '../../utils/progressAnalytics';
import type { TrendPointItem } from './ProgressCharts';
import GoalAndFrequencyRow from './analytics/GoalAndFrequencyRow';
import StrengthAndVolumeCard from './analytics/StrengthAndVolumeCard';
import PersonalRecordsAndBadgesRow from './analytics/PersonalRecordsAndBadgesRow';
import BodyCompositionAndMuscleRow from './analytics/BodyCompositionAndMuscleRow';
import MonthlyProgressReportCard from './analytics/MonthlyProgressReportCard';

interface PerformanceAnalyticsSectionProps {
  logs: WorkoutLogDoc[];
  weightLogs: WeightLogDoc[];
  weightLoading: boolean;
  weightSaving: boolean;
  weightDeletingId: string | null;
  pendingWeightSyncCount?: number;
  weightError: string;
  weekSessions: number;
  weeklyStreak?: number;
  weeklyTargetDays: number;
  profileWeightKg?: number;
  profileHeightCm?: number;
  onAddWeightLog: (input: NewWeightLogInput) => Promise<boolean>;
  onDeleteWeightLog: (logId: string) => Promise<void>;
  onSyncPendingWeight?: () => Promise<number>;
  onRequestAddWorkoutLog?: () => void;
}

export default function PerformanceAnalyticsSection({
  logs,
  weightLogs,
  weightLoading,
  weightSaving,
  weightDeletingId,
  pendingWeightSyncCount = 0,
  weightError,
  weekSessions,
  weeklyStreak = 0,
  weeklyTargetDays,
  profileWeightKg,
  profileHeightCm,
  onAddWeightLog,
  onDeleteWeightLog,
  onSyncPendingWeight,
  onRequestAddWorkoutLog,
}: PerformanceAnalyticsSectionProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith('en') ? 'en-US' : 'tr-TR';
  const todayStr = useMemo(() => getTurkeyDateStr(), []);
  const safeWeeklyTarget = Math.max(1, Math.min(7, weeklyTargetDays || 3));
  const monthlyTarget = safeWeeklyTarget * 4;

  const [progressionMetric, setProgressionMetric] = useState<
    'weight' | 'volume'
  >('weight');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'Tümü'>(
    'Göğüs'
  );
  const [strengthDateRange, setStrengthDateRange] = useState<DateRangeFilterInput>({
    preset: '3m',
  });
  const [weightDateRange, setWeightDateRange] = useState<DateRangeFilterInput>({
    preset: '3m',
  });
  const [muscleDateRange, setMuscleDateRange] = useState<DateRangeFilterInput>({
    preset: 'all',
  });

  const recentMonths = useMemo(() => getRecentMonthKeys(todayStr, 6), [todayStr]);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    todayStr.slice(0, 7)
  );

  const weeklyPoints = useMemo(
    () => buildWeeklyWorkoutCounts(logs, safeWeeklyTarget, todayStr, 8),
    [logs, safeWeeklyTarget, todayStr]
  );

  const monthlyPoints = useMemo(
    () => buildMonthlyWorkoutCounts(logs, safeWeeklyTarget, todayStr, 6, locale),
    [logs, safeWeeklyTarget, todayStr, locale]
  );

  const currentMonthKey = todayStr.slice(0, 7);
  const thisMonthSessions = useMemo(
    () =>
      logs.filter((l) => l.performedDate?.startsWith(currentMonthKey)).length,
    [logs, currentMonthKey]
  );

  const weeklyGoalPct = Math.min(
    100,
    Math.round((weekSessions / safeWeeklyTarget) * 100)
  );
  const monthlyGoalPct = Math.min(
    100,
    Math.round((thisMonthSessions / monthlyTarget) * 100)
  );

  const muscleDistribution = useMemo(
    () => buildMuscleGroupDistribution(logs, muscleDateRange, todayStr),
    [logs, muscleDateRange, todayStr]
  );

  const strengthSeries = useMemo(
    () =>
      buildWeightProgressionSeries(
        logs,
        selectedMuscle,
        3,
        todayStr,
        strengthDateRange
      ),
    [logs, selectedMuscle, strengthDateRange, todayStr]
  );

  const volumeSeries = useMemo(
    () =>
      buildVolumeProgressionSeries(
        logs,
        selectedMuscle,
        3,
        todayStr,
        strengthDateRange
      ),
    [logs, selectedMuscle, strengthDateRange, todayStr]
  );

  const strengthChartPoints: TrendPointItem[] = useMemo(
    () =>
      strengthSeries.points.map((p) => ({
        id: p.id,
        date: p.date,
        label: p.label,
        value: p.weightKg,
        subtitle: p.routineTitle,
        meta: `${t(`common.muscles.${p.muscleGroup}`, { defaultValue: p.muscleGroup })} · ${t('workouts.analytics.setsCount', { sets: p.sets })}`,
      })),
    [strengthSeries.points, t]
  );

  const volumeChartPoints: TrendPointItem[] = useMemo(
    () =>
      volumeSeries.points.map((p, idx) => ({
        id: `${p.isoDate}-${idx}`,
        date: p.isoDate,
        label: p.dateLabel,
        value: p.sessionVolumeKg,
        subtitle: p.routineTitle,
        meta: t('workouts.analytics.cumulativeMeta', {
          sets: p.completedSets,
          total: p.cumulativeVolumeKg.toLocaleString(locale),
        }),
      })),
    [volumeSeries.points, locale, t]
  );

  const personalRecords = useMemo(() => buildPersonalRecords(logs), [logs]);

  const workoutBadges = useMemo(
    () =>
      computeWorkoutBadges({
        logs,
        weightLogs,
        currentStreakWeeks: weeklyStreak,
        thisWeekCount: weekSessions,
        weeklyTarget: safeWeeklyTarget,
      }),
    [logs, weightLogs, weeklyStreak, weekSessions, safeWeeklyTarget]
  );

  const bodyWeightSeries = useMemo(
    () => buildBodyWeightSeries(weightLogs, 3, todayStr, weightDateRange),
    [weightLogs, weightDateRange, todayStr]
  );

  const bodyFatSeries = useMemo(
    () => buildBodyFatSeries(weightLogs, 3, todayStr, weightDateRange),
    [weightLogs, weightDateRange, todayStr]
  );

  const bodyStats = useMemo(
    () => computeBmiStats(weightLogs, profileHeightCm, profileWeightKg),
    [weightLogs, profileHeightCm, profileWeightKg]
  );

  const bodyWeightChartPoints: TrendPointItem[] = useMemo(
    () =>
      bodyWeightSeries.points.map((p) => ({
        id: p.id,
        date: p.date,
        label: p.label,
        value: p.weightKg,
        subtitle: p.notes || t('workouts.analytics.weightLogSubtitle'),
      })),
    [bodyWeightSeries.points, t]
  );

  const bodyFatChartPoints: TrendPointItem[] = useMemo(
    () =>
      bodyFatSeries.points.map((p) => ({
        id: p.id,
        date: p.date,
        label: p.label,
        value: p.bodyFatPct,
        subtitle: t('workouts.analytics.fatLogSubtitle'),
      })),
    [bodyFatSeries.points, t]
  );

  const monthlyReport = useMemo(
    () =>
      buildMonthlyProgressReport(
        logs,
        weightLogs,
        selectedMonthKey,
        safeWeeklyTarget
      ),
    [logs, weightLogs, selectedMonthKey, safeWeeklyTarget]
  );

  const handleExportMonthlyCsv = () => {
    const r = monthlyReport;
    const headers = [
      t('workouts.analytics.csvHeadersMetric'),
      t('workouts.analytics.csvHeadersValue'),
    ];
    const topMuscleText = r.topMuscleGroup
      ? t(`common.muscles.${r.topMuscleGroup}`, {
          defaultValue: r.topMuscleGroup,
        })
      : '—';
    const bestGainMuscleText = r.bestStrengthGain
      ? t(`common.muscles.${r.bestStrengthGain.muscleGroup}`, {
          defaultValue: r.bestStrengthGain.muscleGroup,
        })
      : '';

    const rows: Array<Array<unknown>> = [
      [
        t('workouts.analytics.csvPeriod'),
        formatFullMonthLabel(r.monthKey, locale),
      ],
      [t('workouts.analytics.csvCompleted'), r.sessionsCount],
      [t('workouts.analytics.csvTarget'), r.targetSessions],
      [t('workouts.analytics.csvPct'), `${r.completionPct}%`],
      [
        t('workouts.analytics.csvDeltaPrev'),
        t('workouts.analytics.csvDeltaVal', {
          delta: `${r.sessionDelta >= 0 ? '+' : ''}${r.sessionDelta}`,
          prev: r.prevSessionsCount,
        }),
      ],
      [t('workouts.analytics.csvTotalSets'), r.totalSets],
      [t('workouts.analytics.csvTotalMin'), r.totalMinutes],
      [t('workouts.analytics.csvTotalVol'), r.totalVolumeKg],
      [t('workouts.analytics.csvMaxWeight'), r.maxWeightKg],
      [t('workouts.analytics.csvTopMuscle'), topMuscleText],
      [
        t('workouts.analytics.csvBestGain'),
        r.bestStrengthGain
          ? `${bestGainMuscleText}: ${r.bestStrengthGain.fromKg} kg -> ${r.bestStrengthGain.toKg} kg (${r.bestStrengthGain.deltaKg >= 0 ? '+' : ''}${r.bestStrengthGain.deltaKg} kg)`
          : '—',
      ],
      [
        t('workouts.analytics.csvWeightDelta'),
        r.weightStart !== null && r.weightEnd !== null
          ? `${r.weightStart} kg -> ${r.weightEnd} kg (${r.weightDeltaKg !== null ? `${r.weightDeltaKg >= 0 ? '+' : ''}${r.weightDeltaKg} kg` : t('workouts.analytics.csvSingleMeasure')})`
          : t('workouts.analytics.csvNoRecord'),
      ],
    ];

    exportRowsToCsv(`akin-fitness-gelisim-raporu-${r.monthKey}.csv`, headers, rows);
  };

  return (
    <div className="mb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <p className="text-xs font-medium text-[#00ff66] mb-1">
            {t('workouts.analyticsEyebrow')}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#e2e8f0] tracking-wide">
            {t('workouts.analyticsTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
            {t('workouts.analyticsSubtitle')}
          </p>
        </div>
        <div className="text-xs text-[#94a3b8] tabular-nums">
          {t('workouts.weeklyGoalLabel')}{' '}
          <strong className="text-[#e2e8f0]">
            {safeWeeklyTarget} {t('workouts.daysWord')}
          </strong>{' '}
          · {t('workouts.monthlyGoalLabel')}{' '}
          <strong className="text-[#e2e8f0]">
            {monthlyTarget} {t('workouts.sessionsWord')}
          </strong>
        </div>
      </div>

      <GoalAndFrequencyRow
        safeWeeklyTarget={safeWeeklyTarget}
        monthlyTarget={monthlyTarget}
        weekSessions={weekSessions}
        thisMonthSessions={thisMonthSessions}
        currentMonthKey={currentMonthKey}
        weeklyGoalPct={weeklyGoalPct}
        monthlyGoalPct={monthlyGoalPct}
        weeklyPoints={weeklyPoints}
        monthlyPoints={monthlyPoints}
      />

      <StrengthAndVolumeCard
        progressionMetric={progressionMetric}
        setProgressionMetric={setProgressionMetric}
        selectedMuscle={selectedMuscle}
        setSelectedMuscle={setSelectedMuscle}
        strengthDateRange={strengthDateRange}
        setStrengthDateRange={setStrengthDateRange}
        strengthSeries={strengthSeries}
        volumeSeries={volumeSeries}
        strengthChartPoints={strengthChartPoints}
        volumeChartPoints={volumeChartPoints}
        onRequestAddWorkoutLog={onRequestAddWorkoutLog}
      />

      <PersonalRecordsAndBadgesRow
        personalRecords={personalRecords}
        workoutBadges={workoutBadges}
      />

      <BodyCompositionAndMuscleRow
        weightLogs={weightLogs}
        weightLoading={weightLoading}
        weightSaving={weightSaving}
        weightDeletingId={weightDeletingId}
        pendingWeightSyncCount={pendingWeightSyncCount}
        weightError={weightError}
        profileWeightKg={profileWeightKg}
        profileHeightCm={profileHeightCm}
        weightDateRange={weightDateRange}
        setWeightDateRange={setWeightDateRange}
        muscleDateRange={muscleDateRange}
        setMuscleDateRange={setMuscleDateRange}
        bodyWeightSeries={bodyWeightSeries}
        bodyFatSeries={bodyFatSeries}
        bodyStats={bodyStats}
        bodyWeightChartPoints={bodyWeightChartPoints}
        bodyFatChartPoints={bodyFatChartPoints}
        muscleDistribution={muscleDistribution}
        onAddWeightLog={onAddWeightLog}
        onDeleteWeightLog={onDeleteWeightLog}
        onSyncPendingWeight={onSyncPendingWeight}
      />

      <MonthlyProgressReportCard
        monthlyReport={monthlyReport}
        recentMonths={recentMonths}
        selectedMonthKey={selectedMonthKey}
        setSelectedMonthKey={setSelectedMonthKey}
        onExportMonthlyCsv={handleExportMonthlyCsv}
      />
    </div>
  );
}
