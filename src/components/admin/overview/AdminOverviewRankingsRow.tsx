import React from 'react';
import { useTranslation } from 'react-i18next';
import { Dumbbell, Wrench } from 'lucide-react';
import type { AdminOverviewAnalytics } from '../../../utils/adminAnalytics';

export type ProgramSortMode = 'combined' | 'sessions' | 'likes' | 'trainer';

interface AdminOverviewRankingsRowProps {
  programSort: ProgramSortMode;
  setProgramSort: (mode: ProgramSortMode) => void;
  sortedTopPrograms: AdminOverviewAnalytics['topPrograms'];
  maxProgramMetric: number;
  topEquipmentList: AdminOverviewAnalytics['topEquipment'];
  maxEquipmentScore: number;
}

export default function AdminOverviewRankingsRow({
  programSort,
  setProgramSort,
  sortedTopPrograms,
  maxProgramMetric,
  topEquipmentList,
  maxEquipmentScore,
}: AdminOverviewRankingsRowProps) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* En Çok Kullanılan Antrenman Programları */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#00ff66]" />
              <span>{t('admin.overview.topProgramsTitle')}</span>
            </h3>
            <p className="text-[11px] text-[#94a3b8] mt-0.5">
              {t('admin.overview.topProgramsDesc')}
            </p>
          </div>

          <select
            value={programSort}
            onChange={(e) => setProgramSort(e.target.value as ProgramSortMode)}
            aria-label={t('admin.overview.programSortAria')}
            className="px-2.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[11px] font-medium text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
          >
            <option value="combined">{t('admin.overview.sortCombined')}</option>
            <option value="sessions">{t('admin.overview.sortSessions')}</option>
            <option value="likes">{t('admin.overview.sortLikes')}</option>
            <option value="trainer">{t('admin.overview.sortTrainer')}</option>
          </select>
        </div>

        {sortedTopPrograms.length === 0 ? (
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-4 py-8 text-center">
            <p className="text-xs font-medium text-[#e2e8f0]">
              {t('admin.overview.emptyProgramsTitle')}
            </p>
            <p className="text-[11px] text-[#94a3b8] mt-1">
              {t('admin.overview.emptyProgramsDesc')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedTopPrograms.map((prog, index) => {
              const metricValue =
                programSort === 'sessions'
                  ? prog.completedSessions
                  : programSort === 'likes'
                  ? prog.communityLikes
                  : programSort === 'trainer'
                  ? prog.trainerAssignedCount
                  : prog.score;
              const widthPct = Math.round(
                (metricValue / maxProgramMetric) * 100
              );

              return (
                <div key={prog.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-bold text-[#94a3b8] w-5 tabular-nums shrink-0">
                        #{index + 1}
                      </span>
                      <span className="font-semibold text-[#e2e8f0] truncate">
                        {prog.title}
                      </span>
                      <span className="text-[11px] text-[#94a3b8] shrink-0">
                        ·{' '}
                        {t(`common.categories.${prog.category}`, {
                          defaultValue: prog.category,
                        })}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#00ff66] tabular-nums shrink-0">
                      {t('admin.overview.sessionsCountLabel', {
                        count: prog.completedSessions,
                      })}
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-[#121416] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#00ff66]"
                      style={{ width: `${Math.max(4, widthPct)}%` }}
                    />
                  </div>

                  <p className="text-[11px] text-[#94a3b8] pl-7 tabular-nums">
                    {t('admin.overview.programMetricsLine', {
                      sets: prog.totalSets,
                      minutes: prog.totalMinutes,
                      likes: prog.communityLikes,
                      trainerCount: prog.trainerAssignedCount,
                    })}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* En Çok Tercih Edilen Spor Aletleri */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#38bdf8]" />
            <span>{t('admin.overview.topEquipmentTitle')}</span>
          </h3>
          <p className="text-[11px] text-[#94a3b8] mt-0.5">
            {t('admin.overview.topEquipmentDesc')}
          </p>
        </div>

        {topEquipmentList.length === 0 ? (
          <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-4 py-8 text-center">
            <p className="text-xs font-medium text-[#e2e8f0]">
              {t('admin.overview.emptyEquipmentTitle')}
            </p>
            <p className="text-[11px] text-[#94a3b8] mt-1">
              {t('admin.overview.emptyEquipmentDesc')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {topEquipmentList.map((eq, index) => {
              const widthPct = Math.round(
                (eq.totalScore / maxEquipmentScore) * 100
              );
              const programMentions = eq.routineMentions + eq.trainerMentions;

              return (
                <div key={eq.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-bold text-[#94a3b8] w-5 tabular-nums shrink-0">
                        #{index + 1}
                      </span>
                      <span className="font-semibold text-[#e2e8f0] truncate">
                        {eq.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#38bdf8] tabular-nums shrink-0">
                      {t('admin.overview.pointsLabel', { score: eq.totalScore })}
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-[#121416] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#38bdf8]"
                      style={{ width: `${Math.max(4, widthPct)}%` }}
                    />
                  </div>

                  <p className="text-[11px] text-[#94a3b8] pl-7 tabular-nums">
                    {t('admin.overview.equipmentMetricsLine', {
                      zone: eq.zone,
                      favorites: eq.favoriteCount,
                      mentions: programMentions,
                    })}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
