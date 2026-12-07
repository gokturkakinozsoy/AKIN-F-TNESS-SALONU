import React, { useState } from 'react';
import {
  Check,
  Clock,
  Dumbbell,
  Link2,
  RotateCcw,
  Search,
  Target,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  CATEGORY_CHIPS,
  DURATION_FILTER_CHIPS,
  GOAL_FILTER_CHIPS,
  type CategoryFilter,
  type DurationFilter,
  type ExploreGoalFilter,
  type SortOption,
} from '../../utils/exploreHelpers';
import {
  MUSCLE_FILTER_CHIPS,
  type MuscleFilter,
} from '../../utils/urlQuerySync';

interface ExploreFiltersProps {
  searchQuery: string;
  onChangeSearchQuery: (value: string) => void;
  selectedCategory: CategoryFilter;
  onChangeCategory: (category: CategoryFilter) => void;
  selectedGoal: ExploreGoalFilter;
  onChangeGoal: (goal: ExploreGoalFilter) => void;
  selectedMuscle?: MuscleFilter;
  onChangeMuscle?: (muscle: MuscleFilter) => void;
  selectedDuration: DurationFilter;
  onChangeDuration: (duration: DurationFilter) => void;
  selectedEquipment: string;
  onChangeEquipment: (equipment: string) => void;
  availableEquipments: string[];
  onlyFollowing?: boolean;
  onToggleOnlyFollowing?: () => void;
  followingCount?: number;
  isAuthenticated?: boolean;
  sortBy: SortOption;
  onChangeSortBy: (sort: SortOption) => void;
  totalResults: number;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

export default function ExploreFilters({
  searchQuery,
  onChangeSearchQuery,
  selectedCategory,
  onChangeCategory,
  selectedGoal,
  onChangeGoal,
  selectedMuscle = 'Tümü',
  onChangeMuscle,
  selectedDuration,
  onChangeDuration,
  selectedEquipment,
  onChangeEquipment,
  availableEquipments,
  onlyFollowing = false,
  onToggleOnlyFollowing,
  followingCount = 0,
  isAuthenticated = false,
  sortBy,
  onChangeSortBy,
  totalResults,
  hasActiveFilters,
  onResetFilters,
}: ExploreFiltersProps) {
  const { t } = useTranslation();
  const [linkCopied, setLinkCopied] = useState(false);

  const handleCopyFilterLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Pano erişimi engellenirse sessizce geç
    }
  };

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 sm:p-5 mb-6 space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
        <div className="lg:col-span-5 relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder={t('explore.searchPlaceholder')}
            className="w-full pl-11 pr-10 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/55 text-sm focus:outline-none focus:border-[#00ff66]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
              aria-label={t('explore.clearSearchAria')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="lg:col-span-4 flex items-center gap-2">
          <label
            htmlFor="explore-equipment"
            className="text-xs font-medium text-[#94a3b8] whitespace-nowrap shrink-0 inline-flex items-center gap-1"
          >
            <Wrench className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('explore.equipmentLabel')}</span>
          </label>
          <select
            id="explore-equipment"
            value={selectedEquipment}
            onChange={(e) => onChangeEquipment(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-xs sm:text-sm focus:outline-none focus:border-[#00ff66] cursor-pointer"
          >
            <option value="Tümü">{t('explore.allEquipments')}</option>
            {availableEquipments.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3 flex items-center gap-2">
          <label
            htmlFor="explore-sort"
            className="text-xs font-medium text-[#94a3b8] whitespace-nowrap shrink-0"
          >
            {t('explore.sortLabel')}
          </label>
          <select
            id="explore-sort"
            value={sortBy}
            onChange={(e) => onChangeSortBy(e.target.value as SortOption)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-xs sm:text-sm focus:outline-none focus:border-[#00ff66] cursor-pointer"
          >
            <option value="newest">{t('explore.sortNewest')}</option>
            <option value="most-liked">{t('explore.sortMostLiked')}</option>
            <option value="top-rated">{t('explore.sortTopRated')}</option>
            <option value="shortest-duration">{t('explore.sortShortest')}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {CATEGORY_CHIPS.map((chip) => {
            const Icon = chip.icon;
            const isSelected = selectedCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onChangeCategory(chip.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                    : 'bg-[#121416] text-[#94a3b8] border-white/[0.1] hover:border-white/25 hover:text-[#e2e8f0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{chip.id === 'Tümü' ? t('common.all') : chip.label}</span>
              </button>
            );
          })}
        </div>

        {isAuthenticated && onToggleOnlyFollowing && (
          <button
            type="button"
            onClick={onToggleOnlyFollowing}
            aria-pressed={onlyFollowing}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              onlyFollowing
                ? 'bg-[#38bdf8]/15 text-[#38bdf8] border-[#38bdf8]/60'
                : 'bg-[#121416] text-[#cbd5e1] border-white/[0.1] hover:border-[#38bdf8]/50 hover:text-[#e2e8f0]'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t('explore.followingBtn', { count: followingCount })}</span>
          </button>
        )}
      </div>

      <div className="pt-3 border-t border-white/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#94a3b8] inline-flex items-center gap-1 mr-1">
            <Target className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('explore.goalLabel')}</span>
          </span>
          {GOAL_FILTER_CHIPS.map((g) => {
            const isSelected = selectedGoal === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onChangeGoal(g.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/60'
                    : 'bg-[#121416] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0] hover:border-white/20'
                }`}
              >
                {g.id === 'Tümü' ? t('common.all') : g.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#94a3b8] inline-flex items-center gap-1 mr-1">
            <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('explore.durationLabel')}</span>
          </span>
          {DURATION_FILTER_CHIPS.map((d) => {
            const isSelected = selectedDuration === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onChangeDuration(d.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  isSelected
                    ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/60'
                    : 'bg-[#121416] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0] hover:border-white/20'
                }`}
              >
                {d.id === 'Tümü' ? t('common.all') : d.label}
              </button>
            );
          })}
        </div>
      </div>

      {onChangeMuscle && (
        <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#94a3b8] inline-flex items-center gap-1 mr-1">
            <Dumbbell className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('explore.muscleLabel')}</span>
          </span>
          {MUSCLE_FILTER_CHIPS.map((m) => {
            const isSelected = selectedMuscle === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMuscle(m.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/60'
                    : 'bg-[#121416] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0] hover:border-white/20'
                }`}
              >
                {t(m.i18nKey, { defaultValue: m.defaultLabel })}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
        <span className="text-[#94a3b8] tabular-nums">
          <strong className="text-[#e2e8f0]">{totalResults}</strong>{' '}
          {t('explore.resultsCount')}
        </span>
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => void handleCopyFilterLink()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#cbd5e1] hover:text-[#00ff66] transition-colors cursor-pointer"
            >
              {linkCopied ? (
                <Check className="w-3.5 h-3.5 text-[#00ff66]" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span>
                {linkCopied
                  ? t('explore.copied')
                  : t('explore.copyFilterLinkBtn')}
              </span>
            </button>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00ff66] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('explore.resetFilters')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
