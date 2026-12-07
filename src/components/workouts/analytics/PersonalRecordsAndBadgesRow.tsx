import React from 'react';
import { useTranslation } from 'react-i18next';
import { Award, Trophy } from 'lucide-react';
import { formatTurkishDate } from '../../../utils/membershipHelpers';
import type {
  buildPersonalRecords,
  computeWorkoutBadges,
} from '../../../utils/progressAnalytics';

interface PersonalRecordsAndBadgesRowProps {
  personalRecords: ReturnType<typeof buildPersonalRecords>;
  workoutBadges: ReturnType<typeof computeWorkoutBadges>;
}

export default function PersonalRecordsAndBadgesRow({
  personalRecords,
  workoutBadges,
}: PersonalRecordsAndBadgesRowProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Kişisel Rekorlar (PR) */}
      <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[#fbbf24] block mb-1">
              {t('workouts.analytics.prEyebrow')}
            </span>
            <h3 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#fbbf24]" />
              <span>{t('workouts.analytics.prTitle')}</span>
            </h3>
          </div>
          {personalRecords.heaviestLift && (
            <span className="text-xs text-[#94a3b8] tabular-nums">
              {t('workouts.analytics.prHeaviest')}{' '}
              <strong className="text-[#00ff66]">
                {personalRecords.heaviestLift.maxWeightKg} kg
              </strong>
            </span>
          )}
        </div>

        {personalRecords.records.length === 0 ? (
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-4 py-6 text-center text-xs text-[#94a3b8]">
            {t('workouts.analytics.prEmpty')}
          </div>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {personalRecords.records.map((pr, idx) => (
              <div
                key={pr.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.06] text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#fbbf24] tabular-nums">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-[#e2e8f0] truncate">
                      {pr.title}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#94a3b8] tabular-nums">
                    {t('workouts.analytics.prMeta', {
                      muscle: t(`common.muscles.${pr.muscleGroup}`, {
                        defaultValue: pr.muscleGroup,
                      }),
                      count: pr.sessionsCount,
                      date: formatTurkishDate(pr.bestDate, locale),
                    })}
                  </span>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="block font-bold text-[#00ff66]">
                    {pr.maxWeightKg} kg
                  </span>
                  <span className="block text-[11px] text-[#94a3b8]">
                    {t('workouts.analytics.prVolume', {
                      vol: pr.maxVolumeKg.toLocaleString(locale),
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Seri & Başarım Rozetleri */}
      <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[#00ff66] block mb-1">
              {t('workouts.analytics.badgesEyebrow')}
            </span>
            <h3 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#00ff66]" />
              <span>{t('workouts.analytics.badgesTitle')}</span>
            </h3>
          </div>
          <span className="text-xs text-[#94a3b8] tabular-nums">
            {t('workouts.analytics.badgesEarnedCount')}{' '}
            <strong className="text-[#00ff66]">
              {workoutBadges.filter((b) => b.earned).length}
            </strong>{' '}
            / {workoutBadges.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {workoutBadges.map((badge) => {
            const pct = Math.min(
              100,
              Math.round(
                (badge.progressCurrent / Math.max(1, badge.progressTarget)) *
                  100
              )
            );
            return (
              <div
                key={badge.id}
                className={`p-3 rounded-lg border transition-colors ${
                  badge.earned
                    ? 'bg-[#00ff66]/10 border-[#00ff66]/40'
                    : 'bg-[#121416] border-white/[0.06] opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`text-xs font-bold ${
                      badge.earned ? 'text-[#00ff66]' : 'text-[#e2e8f0]'
                    }`}
                  >
                    {t(`common.badgeItems.${badge.id}.title`, {
                      defaultValue: badge.title,
                    })}
                  </span>
                  <span className="text-[11px] font-semibold text-[#94a3b8] tabular-nums">
                    {badge.earned
                      ? t('workouts.analytics.badgeEarnedLabel')
                      : `${badge.progressCurrent}/${badge.progressTarget}`}
                  </span>
                </div>
                <p className="text-[11px] text-[#94a3b8] leading-snug mb-2">
                  {t(`common.badgeItems.${badge.id}.description`, {
                    target: badge.progressTarget,
                    defaultValue: badge.description,
                  })}
                </p>
                <div className="h-1.5 rounded-full bg-[#1a1d20] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: badge.earned ? '#00ff66' : '#38bdf8',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
