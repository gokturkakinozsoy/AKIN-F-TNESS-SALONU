import React from 'react';
import {
  Clock,
  Dumbbell,
  Heart,
  Star,
  User as UserIcon,
  UserCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExploreRoutineDoc } from '../../types/fitness';
import {
  CATEGORY_ICON_MAP,
  GOAL_BADGE_LABELS,
  computeAverageRating,
  formatPrivacyAuthorName,
  inferRoutineGoal,
} from '../../utils/exploreHelpers';

interface RoutineCardProps {
  routine: ExploreRoutineDoc;
  isLiked: boolean;
  isLiking: boolean;
  isFollowingAuthor?: boolean;
  isAuthenticated: boolean;
  showLoginNotice: boolean;
  onSelect: (routine: ExploreRoutineDoc) => void;
  onToggleLike: (e: React.MouseEvent, routine: ExploreRoutineDoc) => void;
}

export default function RoutineCard({
  routine,
  isLiked,
  isLiking,
  isFollowingAuthor = false,
  isAuthenticated,
  showLoginNotice,
  onSelect,
  onToggleLike,
}: RoutineCardProps) {
  const { t } = useTranslation();
  const CategoryIcon = CATEGORY_ICON_MAP[routine.category] || Dumbbell;
  const formattedAuthor = formatPrivacyAuthorName(routine.authorName);
  const likes = routine.likesCount ?? 0;
  const goalLabel = GOAL_BADGE_LABELS[inferRoutineGoal(routine)];
  const ratingInfo = computeAverageRating(routine.ratingSum, routine.ratingCount);

  return (
    <div
      onClick={() => onSelect(routine)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(routine);
        }
      }}
      className="bg-[#1a1d20] border border-white/[0.08] hover:border-[#00ff66]/50 rounded-xl p-6 flex flex-col justify-between transition-all cursor-pointer group text-left"
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#121416] border border-white/[0.08] text-xs font-semibold text-[#00ff66]">
              <CategoryIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{routine.category}</span>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#121416] border border-white/[0.06] text-[11px] font-medium text-[#cbd5e1]">
              {goalLabel}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs text-[#94a3b8] tabular-nums shrink-0">
            <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('explore.durationMinShort', { min: routine.durationMin })}</span>
          </div>
        </div>

        <h2 className="text-lg font-bold text-[#e2e8f0] group-hover:text-[#00ff66] transition-colors mb-2 line-clamp-2">
          {routine.title}
        </h2>

        <div className="flex flex-wrap gap-1.5 mt-3 mb-5">
          {routine.equipments?.slice(0, 3).map((eq, idx) => (
            <span
              key={idx}
              className="px-2.5 py-1 rounded bg-[#121416] border border-white/[0.06] text-[11px] text-[#94a3b8]"
            >
              {eq}
            </span>
          ))}
          {(routine.equipments?.length || 0) > 3 && (
            <span className="px-2 py-1 rounded bg-[#121416] text-[11px] text-[#00ff66] font-medium">
              +{(routine.equipments?.length || 0) - 3}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3 text-xs">
          <div className="min-w-0 flex items-center gap-2 text-[#e2e8f0]">
            <div className="w-6 h-6 rounded-full bg-[#121416] border border-white/[0.1] flex items-center justify-center text-[#00ff66] shrink-0">
              <UserIcon className="w-3.5 h-3.5" />
            </div>
            <span className="font-medium truncate">{formattedAuthor}</span>
            {isFollowingAuthor && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#38bdf8] shrink-0">
                <UserCheck className="w-3 h-3" />
                <span>{t('explore.followingStatus')}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className="inline-flex items-center gap-1 text-xs font-medium text-[#cbd5e1] tabular-nums"
              title={
                ratingInfo.count > 0
                  ? t('explore.ratingSummaryTitle', {
                      avg: ratingInfo.average.toFixed(1),
                      count: ratingInfo.count,
                    })
                  : t('explore.noRatingYetTitle')
              }
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  ratingInfo.count > 0
                    ? 'text-amber-400 fill-amber-400'
                    : 'text-[#64748b]'
                }`}
              />
              <span>
                {ratingInfo.count > 0
                  ? `${ratingInfo.average.toFixed(1)} (${ratingInfo.count})`
                  : '—'}
              </span>
            </span>

            <button
              type="button"
              onClick={(e) => onToggleLike(e, routine)}
              disabled={isLiking}
              aria-pressed={isLiked}
              title={
                !isAuthenticated
                  ? t('explore.loginToLikeTitle')
                  : isLiked
                  ? t('explore.unlikeTitle')
                  : t('explore.likeWorkoutTitle')
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors tabular-nums cursor-pointer disabled:opacity-60 ${
                isLiked
                  ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                  : 'bg-[#121416] border-white/[0.1] text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66]'
              }`}
            >
              <Heart
                className="w-3.5 h-3.5 text-[#00ff66]"
                fill={isLiked ? 'currentColor' : 'none'}
              />
              <span className="font-semibold">{likes}</span>
            </button>
          </div>
        </div>

        {showLoginNotice && (
          <p className="text-[11px] font-medium text-amber-400 text-right" role="alert">
            {t('explore.loginToLikeTitle')}
          </p>
        )}
      </div>
    </div>
  );
}
