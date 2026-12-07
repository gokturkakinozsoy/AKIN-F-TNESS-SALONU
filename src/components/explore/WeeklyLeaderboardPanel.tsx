import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Star,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CommunityLeaderboardEntry } from '../../utils/exploreHelpers';

interface WeeklyLeaderboardPanelProps {
  entries: CommunityLeaderboardEntry[];
  currentUserId?: string | null;
  followingIds: string[];
  busyFollowId: string | null;
  onToggleFollow: (targetUserId: string, targetAuthorName: string) => void;
}

export default function WeeklyLeaderboardPanel({
  entries,
  currentUserId,
  followingIds,
  busyFollowId,
  onToggleFollow,
}: WeeklyLeaderboardPanelProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(true);

  if (entries.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={t('explore.leaderboardTitle')}
      className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 sm:p-5 mb-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 flex items-center justify-center text-[#00ff66] shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#e2e8f0]">
              {t('explore.leaderboardTitle')}
            </h2>
            <p className="text-[11px] text-[#94a3b8]">
              {t('explore.leaderboardSubtitle', { count: entries.length })}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.08] text-xs font-semibold text-[#cbd5e1] hover:border-[#00ff66]/60 hover:text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{expanded ? t('explore.collapse') : t('explore.show')}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {entries.map((entry, idx) => {
            const isSelf = Boolean(currentUserId && entry.userId === currentUserId);
            const isFollowing = followingIds.includes(entry.userId);
            const isBusy = busyFollowId === entry.userId;

            return (
              <div
                key={entry.userId}
                className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          idx === 0
                            ? 'text-[#00ff66]'
                            : idx <= 2
                            ? 'text-[#38bdf8]'
                            : 'text-[#94a3b8]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-bold text-[#e2e8f0] truncate">
                        {entry.displayName}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#94a3b8] mt-1 tabular-nums">
                      {entry.publishedRoutinesCount} {t('explore.programsWord')} ·{' '}
                      {entry.totalLikes} {t('explore.likesWord')}
                      {entry.avgRating > 0 && (
                        <>
                          {' '}
                          ·{' '}
                          <span className="text-amber-300 inline-flex items-center gap-0.5">
                            <Star className="w-3 h-3 fill-current inline" />
                            {entry.avgRating.toFixed(1)}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <span className="text-xs font-bold text-[#00ff66] tabular-nums shrink-0">
                    {entry.weeklyScore} p
                  </span>
                </div>

                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#94a3b8] inline-flex items-center gap-1 tabular-nums">
                    <Users className="w-3 h-3 text-[#00ff66]" />
                    {entry.followersCount} {t('explore.followersWord')}
                  </span>

                  {!isSelf ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onToggleFollow(entry.userId, entry.displayName)
                      }
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        isFollowing
                          ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                          : 'bg-[#1a1d20] border-white/[0.1] text-[#e2e8f0] hover:border-[#00ff66]'
                      }`}
                    >
                      {isFollowing ? (
                        <>
                          <UserCheck className="w-3 h-3" />
                          <span>{t('explore.followingStatus')}</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3 h-3" />
                          <span>{t('explore.followAction')}</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#00ff66]">
                      {t('explore.youLabel')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
