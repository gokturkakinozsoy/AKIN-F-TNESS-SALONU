import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3, Target } from 'lucide-react';
import {
  formatFullMonthLabel,
  type FrequencyBarPoint,
} from '../../../utils/progressAnalytics';
import { SvgWorkoutFrequencyChart } from '../ProgressCharts';

interface GoalAndFrequencyRowProps {
  safeWeeklyTarget: number;
  monthlyTarget: number;
  weekSessions: number;
  thisMonthSessions: number;
  currentMonthKey: string;
  weeklyGoalPct: number;
  monthlyGoalPct: number;
  weeklyPoints: FrequencyBarPoint[];
  monthlyPoints: FrequencyBarPoint[];
}

export default function GoalAndFrequencyRow({
  safeWeeklyTarget,
  monthlyTarget,
  weekSessions,
  thisMonthSessions,
  currentMonthKey,
  weeklyGoalPct,
  monthlyGoalPct,
  weeklyPoints,
  monthlyPoints,
}: GoalAndFrequencyRowProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';
  const [frequencyMode, setFrequencyMode] = useState<'weekly' | 'monthly'>(
    'weekly'
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Hedeflenen ve Gerçekleşen Antrenman Sayısı */}
      <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[#00ff66] block mb-1">
              {t('workouts.analytics.goalEyebrow')}
            </span>
            <h3 className="text-base font-bold text-[#e2e8f0]">
              {t('workouts.analytics.goalTitle')}
            </h3>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('workouts.analytics.goalSubtitle', { count: safeWeeklyTarget })}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#121416] border border-white/[0.08] flex items-center justify-center text-[#00ff66] shrink-0">
            <Target className="w-4 h-4" />
          </div>
        </div>

        <div className="space-y-4">
          {/* Bu Hafta */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-[#e2e8f0]">
                {t('workouts.analytics.thisWeekRange')}
              </span>
              <span className="tabular-nums text-[#94a3b8]">
                <strong className="text-[#e2e8f0] text-sm">
                  {weekSessions}
                </strong>{' '}
                {t('workouts.analytics.ofWorkouts', { target: safeWeeklyTarget })}{' '}
                <span
                  className={
                    weeklyGoalPct >= 100
                      ? 'text-[#00ff66] font-semibold'
                      : 'text-[#38bdf8] font-semibold'
                  }
                >
                  {i18n.language === 'en' ? `${weeklyGoalPct}%` : `%${weeklyGoalPct}`}
                </span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#121416] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${weeklyGoalPct}%`,
                  backgroundColor: weeklyGoalPct >= 100 ? '#00ff66' : '#38bdf8',
                }}
              />
            </div>
            <p className="text-[11px] text-[#94a3b8]">
              {weekSessions >= safeWeeklyTarget
                ? t('workouts.analytics.weeklyGoalDone')
                : t('workouts.analytics.weeklyGoalLeft', {
                    count: safeWeeklyTarget - weekSessions,
                  })}
            </p>
          </div>

          {/* Bu Ay */}
          <div className="space-y-2 pt-3 border-t border-white/[0.06]">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-[#e2e8f0]">
                {t('workouts.analytics.thisMonthLabel', {
                  month: formatFullMonthLabel(currentMonthKey, locale),
                })}
              </span>
              <span className="tabular-nums text-[#94a3b8]">
                <strong className="text-[#e2e8f0] text-sm">
                  {thisMonthSessions}
                </strong>{' '}
                {t('workouts.analytics.ofWorkouts', { target: monthlyTarget })}{' '}
                <span
                  className={
                    monthlyGoalPct >= 100
                      ? 'text-[#00ff66] font-semibold'
                      : 'text-[#38bdf8] font-semibold'
                  }
                >
                  {i18n.language === 'en' ? `${monthlyGoalPct}%` : `%${monthlyGoalPct}`}
                </span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#121416] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${monthlyGoalPct}%`,
                  backgroundColor: monthlyGoalPct >= 100 ? '#00ff66' : '#38bdf8',
                }}
              />
            </div>
            <p className="text-[11px] text-[#94a3b8]">
              {thisMonthSessions >= monthlyTarget
                ? t('workouts.analytics.monthlyGoalDone')
                : t('workouts.analytics.monthlyGoalLeft', {
                    count: monthlyTarget - thisMonthSessions,
                  })}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#94a3b8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#00ff66]" />
            {t('workouts.analytics.legendDone')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
            {t('workouts.analytics.legendProgress')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#fbbf24]" />
            {t('workouts.analytics.legendLine')}
          </span>
        </div>
      </div>

      {/* Haftalık ve Aylık Antrenman Sayısı Grafiği */}
      <div className="lg:col-span-7 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[#00ff66] block mb-1">
              {t('workouts.analytics.freqEyebrow')}
            </span>
            <h3 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#00ff66]" />
              <span>{t('workouts.analytics.freqTitle')}</span>
            </h3>
          </div>

          <div className="inline-flex rounded-lg bg-[#121416] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setFrequencyMode('weekly')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                frequencyMode === 'weekly'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('workouts.analytics.freqWeekly')}
            </button>
            <button
              type="button"
              onClick={() => setFrequencyMode('monthly')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                frequencyMode === 'monthly'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('workouts.analytics.freqMonthly')}
            </button>
          </div>
        </div>

        <SvgWorkoutFrequencyChart
          points={frequencyMode === 'weekly' ? weeklyPoints : monthlyPoints}
          mode={frequencyMode}
        />
      </div>
    </div>
  );
}
