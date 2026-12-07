import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Dumbbell,
  Image as ImageIcon,
  Link2,
  Maximize2,
  MessageSquareText,
  PersonStanding,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EQUIPMENT_LIST } from '../../data/equipment';
import {
  getLocalizedEquipmentItem,
  getLocalizedEquipmentList,
  getLocalizedGoals,
} from '../../data/equipmentLocalized';
import type { EquipmentItem, GoalId, LevelType } from '../../types/fitness';
import { useAuth } from '../../contexts/AuthContext';
import { useGymStatus } from '../../contexts/GymStatusContext';
import {
  buildEquipmentSearchParams,
  matchesEquipmentMuscleFilter,
  matchesEquipmentSearchQuery,
  MUSCLE_FILTER_CHIPS,
  parseEquipmentSearchParams,
  type EquipmentQueryState,
  type MuscleFilter,
} from '../../utils/urlQuerySync';
import EquipmentDemoPlayer from '../equipment/EquipmentDemoPlayer';
import InteractiveMuscleMapFilter from '../equipment/InteractiveMuscleMapFilter';
import MuscleAnatomyDiagram from '../equipment/MuscleAnatomyDiagram';
import EquipmentVideoGuideModal from '../equipment/EquipmentVideoGuideModal';
import { getPrefetchHandlers } from '../../utils/routePrefetch';

type InspectorTab = 'muscles' | 'setup' | 'technique' | 'levels';
const LEVELS: LevelType[] = ['Başlangıç', 'Orta', 'İleri'];

export default function EquipmentGuideSection() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const {
    selectedGoal,
    setSelectedGoal,
    activeEquipment,
    favoriteIds,
    togglingFavId,
    handleSelectGoal,
    setActiveEquipment,
    handleToggleFavorite,
    navigateToPreRegister,
  } = useAuth();
  const { openAiPlannerModal, openAiFormCoachModal } = useGymStatus();
  const [mediaMode, setMediaMode] = useState<'video' | 'photo'>('video');
  const [formMode, setFormMode] = useState<'correct' | 'incorrect'>('correct');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('muscles');
  const [selectedLevel, setSelectedLevel] = useState<LevelType>(activeEquipment.level);
  const [modalEquipment, setModalEquipment] = useState<EquipmentItem | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showBodyMap, setShowBodyMap] = useState(false);

  const urlQuery = useMemo(
    () => parseEquipmentSearchParams(searchParams),
    [searchParams]
  );
  const [searchInput, setSearchInput] = useState(urlQuery.q);
  const prevUrlGoalRef = useRef<GoalId | null>(urlQuery.goal);

  useEffect(() => {
    setSearchInput(urlQuery.q);
  }, [urlQuery.q]);

  useEffect(() => {
    const syncSearchOnPopState = () => {
      const nextQ = new URLSearchParams(window.location.search).get('q') ?? '';
      setSearchInput(nextQ);
    };
    window.addEventListener('popstate', syncSearchOnPopState);
    return () => window.removeEventListener('popstate', syncSearchOnPopState);
  }, []);

  const effectiveGoal: GoalId = urlQuery.goal ?? selectedGoal;
  const selectedMuscle: MuscleFilter = urlQuery.muscle;

  const updateEquipmentUrl = useCallback(
    (nextState: EquipmentQueryState, replace = false) => {
      const nextParams = buildEquipmentSearchParams(nextState);
      const nextSearchStr = nextParams.toString();
      if (nextSearchStr === searchParams.toString()) return;
      navigate(
        {
          pathname: location.pathname,
          search: nextSearchStr ? `?${nextSearchStr}` : '',
          hash: location.hash,
        },
        { replace }
      );
    },
    [location.hash, location.pathname, navigate, searchParams]
  );

  useEffect(() => {
    if (urlQuery.goal !== null) {
      if (selectedGoal !== urlQuery.goal) {
        setSelectedGoal(urlQuery.goal);
      }
    } else if (prevUrlGoalRef.current !== null) {
      setSelectedGoal('baslangic');
    }
    prevUrlGoalRef.current = urlQuery.goal;
  }, [selectedGoal, setSelectedGoal, urlQuery.goal]);

  const filteredCanonical = useMemo(
    () =>
      EQUIPMENT_LIST.filter(
        (item) =>
          item.goal.includes(effectiveGoal) &&
          matchesEquipmentMuscleFilter(item, selectedMuscle) &&
          matchesEquipmentSearchQuery(item, searchInput)
      ),
    [effectiveGoal, searchInput, selectedMuscle]
  );

  useEffect(() => {
    if (urlQuery.equipmentId) {
      const explicitItem = EQUIPMENT_LIST.find(
        (item) => item.id === urlQuery.equipmentId
      );
      if (explicitItem && activeEquipment.id !== explicitItem.id) {
        setActiveEquipment(explicitItem);
        return;
      }
    }
    if (
      filteredCanonical.length > 0 &&
      !filteredCanonical.some((item) => item.id === activeEquipment.id)
    ) {
      setActiveEquipment(filteredCanonical[0]);
    }
  }, [
    activeEquipment.id,
    filteredCanonical,
    setActiveEquipment,
    urlQuery.equipmentId,
  ]);

  useEffect(() => {
    setSelectedLevel(activeEquipment.level);
    setFormMode('correct');
  }, [activeEquipment.id, activeEquipment.level]);

  const localizedList = getLocalizedEquipmentList(i18n.language);
  const filteredEquipment = filteredCanonical.map(
    (c) => localizedList.find((l) => l.id === c.id) || c
  );
  const localizedActive = getLocalizedEquipmentItem(activeEquipment, i18n.language);
  const localizedGoals = getLocalizedGoals(i18n.language);

  const activeLevelGuide = localizedActive.levelGuides[selectedLevel];

  const hasActiveEquipmentFilters =
    effectiveGoal !== 'baslangic' ||
    selectedMuscle !== 'Tümü' ||
    searchInput.trim().length > 0 ||
    Boolean(urlQuery.equipmentId);

  const getLiveEquipmentQuery = useCallback(() => {
    if (typeof window !== 'undefined') {
      return parseEquipmentSearchParams(
        new URLSearchParams(window.location.search)
      );
    }
    return urlQuery;
  }, [urlQuery]);

  const handleGoalClick = (goalId: GoalId) => {
    void handleSelectGoal(goalId);
    const live = getLiveEquipmentQuery();
    const keepEquipment =
      live.equipmentId &&
      EQUIPMENT_LIST.some(
        (item) =>
          item.id === live.equipmentId &&
          item.goal.includes(goalId) &&
          matchesEquipmentMuscleFilter(item, live.muscle) &&
          matchesEquipmentSearchQuery(item, live.q)
      )
        ? live.equipmentId
        : null;
    updateEquipmentUrl({
      goal: goalId === 'baslangic' ? null : goalId,
      muscle: live.muscle,
      q: live.q,
      equipmentId: keepEquipment,
    });
  };

  const handleSelectMuscle = (muscle: MuscleFilter) => {
    const live = getLiveEquipmentQuery();
    const liveGoal = live.goal ?? effectiveGoal;
    const keepEquipment =
      live.equipmentId &&
      EQUIPMENT_LIST.some(
        (item) =>
          item.id === live.equipmentId &&
          item.goal.includes(liveGoal) &&
          matchesEquipmentMuscleFilter(item, muscle) &&
          matchesEquipmentSearchQuery(item, live.q)
      )
        ? live.equipmentId
        : null;
    updateEquipmentUrl({
      goal: liveGoal === 'baslangic' ? null : liveGoal,
      muscle,
      q: live.q,
      equipmentId: keepEquipment,
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    const live = getLiveEquipmentQuery();
    const liveGoal = live.goal ?? effectiveGoal;
    const hadQ =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).has('q')
        : searchParams.has('q');
    const hasNextQ = value.trim().length > 0;
    updateEquipmentUrl(
      {
        goal: liveGoal === 'baslangic' ? null : liveGoal,
        muscle: live.muscle,
        q: value,
        equipmentId: live.equipmentId,
      },
      hadQ && hasNextQ
    );
  };

  const handleSelectStation = (canonicalItem: EquipmentItem) => {
    setActiveEquipment(canonicalItem);
    const live = getLiveEquipmentQuery();
    const liveGoal = live.goal ?? effectiveGoal;
    updateEquipmentUrl({
      goal: liveGoal === 'baslangic' ? null : liveGoal,
      muscle: live.muscle,
      q: searchInput,
      equipmentId: canonicalItem.id,
    });
  };

  const handleResetEquipmentFilters = () => {
    setSearchInput('');
    void handleSelectGoal('baslangic');
    updateEquipmentUrl({
      goal: null,
      muscle: 'Tümü',
      q: '',
      equipmentId: null,
    });
  };

  const handleCopyFilterLink = async () => {
    try {
      const shareParams = buildEquipmentSearchParams({
        goal: effectiveGoal,
        muscle: selectedMuscle,
        q: searchInput,
        equipmentId: activeEquipment.id,
      });
      const shareUrl = `${window.location.origin}${location.pathname}?${shareParams.toString()}#alet-rehberi`;
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Pano erişimi engellenirse sessizce geç
    }
  };

  return (
    <section id="alet-rehberi" className="relative py-12 lg:py-16">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="rounded-3xl bg-[#181b1e]/85 border border-white/[0.08] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-8 gap-6">
            <div>
              <p className="text-xs font-medium text-[#00ff66] mb-2">
                {t('equipment.eyebrow')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
                {t('equipment.title')}
              </h2>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <p className="text-sm text-[#94a3b8] max-w-md">
                {t('equipment.subtitle')}
              </p>
              <button
                type="button"
                onClick={openAiPlannerModal}
                {...getPrefetchHandlers('ai-modal')}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/40 hover:bg-[#00ff66] hover:text-[#121416] transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('equipment.aiButton')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {localizedGoals.map((g) => {
              const isSelected = effectiveGoal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleGoalClick(g.id)}
                  aria-pressed={isSelected}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#121416] border-[#00ff66] text-[#e2e8f0]'
                      : 'bg-[#121416]/50 border-white/[0.07] text-[#94a3b8] hover:border-white/20'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#e2e8f0] mb-1">
                    {g.label}
                  </div>
                  <div className="text-xs text-[#94a3b8] leading-snug">
                    {g.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mb-6 p-3.5 rounded-2xl bg-[#121416]/75 border border-white/[0.08] flex flex-col gap-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 md:max-w-sm">
                <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder={t('equipment.searchPlaceholder')}
                  aria-label={t('equipment.searchPlaceholder')}
                  className="w-full pl-10 pr-9 py-2 rounded-lg bg-[#181b1e] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/60 text-xs sm:text-sm focus:outline-none focus:border-[#00ff66]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    aria-label={t('equipment.clearSearchAria')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#94a3b8] mr-1">
                  {t('equipment.muscleFilterLabel')}
                </span>
                {MUSCLE_FILTER_CHIPS.map((chip) => {
                  const isSelected = selectedMuscle === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => handleSelectMuscle(chip.id)}
                      aria-pressed={isSelected}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/60'
                          : 'bg-[#181b1e] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0] hover:border-white/20'
                      }`}
                    >
                      {t(chip.i18nKey, { defaultValue: chip.defaultLabel })}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowBodyMap((prev) => !prev)}
                  aria-expanded={showBodyMap}
                  aria-controls="interactive-muscle-map-filter"
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    showBodyMap
                      ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                      : 'bg-[#181b1e] text-[#cbd5e1] border-white/[0.12] hover:border-[#00ff66]/50 hover:text-[#00ff66]'
                  }`}
                >
                  <PersonStanding className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('equipment.bodyMapToggleBtn')}</span>
                </button>
              </div>
            </div>

            {showBodyMap && (
              <InteractiveMuscleMapFilter
                selectedMuscle={selectedMuscle}
                effectiveGoal={effectiveGoal}
                onSelectMuscle={handleSelectMuscle}
                onClose={() => setShowBodyMap(false)}
              />
            )}

            {hasActiveEquipmentFilters && (
              <div className="flex flex-wrap items-center justify-end gap-4 pt-2 border-t border-white/[0.06] text-xs">
                <button
                  type="button"
                  onClick={() => void handleCopyFilterLink()}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#cbd5e1] hover:text-[#00ff66] transition-colors cursor-pointer"
                >
                  {linkCopied ? (
                    <Check className="w-3.5 h-3.5 text-[#00ff66]" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {linkCopied
                      ? t('equipment.filterLinkCopied')
                      : t('equipment.copyFilterLinkBtn')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleResetEquipmentFilters}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#00ff66] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('equipment.resetFiltersBtn')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Sol Liste */}
            <div className="lg:col-span-5 space-y-3">
              <div className="text-xs font-medium text-[#94a3b8] uppercase tracking-wider mb-3">
                {t('equipment.listHeading', { count: filteredEquipment.length })}
              </div>

              <div className="space-y-3">
                {filteredEquipment.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#121416] border border-white/[0.08] text-center space-y-3">
                    <p className="text-xs sm:text-sm text-[#94a3b8]">
                      {t('equipment.noStationsFoundTitle')}
                    </p>
                    <button
                      type="button"
                      onClick={handleResetEquipmentFilters}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00ff66]/15 border border-[#00ff66]/50 text-[#00ff66] text-xs font-semibold hover:bg-[#00ff66] hover:text-[#121416] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('equipment.resetFiltersBtn')}</span>
                    </button>
                  </div>
                ) : (
                filteredEquipment.map((item) => {
                  const canonicalItem =
                    EQUIPMENT_LIST.find((c) => c.id === item.id) || item;
                  const isActive = activeEquipment.id === item.id;
                  const isFav = favoriteIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectStation(canonicalItem)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectStation(canonicalItem);
                        }
                      }}
                      className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                        isActive
                          ? 'bg-[#121416] border-[#00ff66]'
                          : 'bg-[#121416]/60 border-white/[0.06] hover:border-white/20'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#00ff66] mb-1">
                          <span>{item.zone}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{item.videoDurationLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#94a3b8]">
                            {t(`common.levels.${item.level}`, {
                              defaultValue: item.level,
                            })}
                          </span>
                        </div>
                        <div className="font-semibold text-sm text-[#e2e8f0]">
                          {item.name}
                        </div>
                        <div className="text-xs text-[#94a3b8] mt-1">
                          {item.targetMuscle} · {item.sets}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={togglingFavId === item.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleFavorite(canonicalItem);
                          }}
                          title={
                            isFav
                              ? t('equipment.removeFromFavorites')
                              : t('equipment.addToFavoritesAria')
                          }
                          aria-label={
                            isFav
                              ? t('equipment.removeFromFavorites')
                              : t('equipment.addToFavoritesAria')
                          }
                          className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                            isFav
                              ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                              : 'bg-[#1a1d20] border-white/[0.08] text-[#94a3b8] hover:text-[#00ff66]'
                          }`}
                        >
                          <Bookmark
                            className="w-4 h-4"
                            fill={isFav ? 'currentColor' : 'none'}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectStation(canonicalItem);
                          }}
                          aria-label={t('equipment.viewDetailsAria')}
                          className="p-1.5 cursor-pointer"
                        >
                          <ArrowRight
                            className={`w-4 h-4 transition-transform ${
                              isActive
                                ? 'text-[#00ff66] translate-x-0.5'
                                : 'text-[#94a3b8]'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] flex items-center justify-between gap-4">
                <div className="text-xs text-[#94a3b8]">
                  {t('equipment.tryRouteQuestion')}
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPreRegister(effectiveGoal)}
                  {...getPrefetchHandlers('pre-register')}
                  className="px-4 py-2 bg-[#00ff66] text-[#121416] text-xs font-semibold rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t('equipment.registerWithRouteBtn')}
                </button>
              </div>
            </div>

            {/* Sağ İstasyon İnceleme Paneli */}
            <div className="lg:col-span-7 bg-[#121416] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col">
              {/* Üst Başlık ve Medya Değiştirici */}
              <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-[#00ff66] font-medium mb-1">
                    {localizedActive.zone} ·{' '}
                    {t('equipment.recommendedLevel', {
                      level: t(`common.levels.${localizedActive.level}`, {
                        defaultValue: localizedActive.level,
                      }),
                    })}
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#e2e8f0]">
                    {localizedActive.name}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#181b1e] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setMediaMode('video')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        mediaMode === 'video'
                          ? 'bg-[#00ff66] text-[#121416]'
                          : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{t('equipment.videoTab')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaMode('photo')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        mediaMode === 'photo'
                          ? 'bg-[#00ff66] text-[#121416]'
                          : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{t('equipment.photoTab')}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setModalEquipment(activeEquipment)}
                    title={t('equipment.openFullGuideTitle')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#181b1e] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/50 hover:text-[#00ff66] transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t('equipment.fullGuideShort')}</span>
                  </button>
                </div>
              </div>

              {/* Medya Alanı */}
              <div className="p-5 sm:p-6 pb-0">
                {mediaMode === 'video' ? (
                  <EquipmentDemoPlayer
                    equipmentName={localizedActive.name}
                    motionType={localizedActive.videoMotionType}
                    durationLabel={localizedActive.videoDurationLabel}
                    formMode={formMode}
                    onFormModeChange={setFormMode}
                  />
                ) : (
                  <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-white/[0.08] bg-[#101316]">
                    <img
                      src={localizedActive.image}
                      alt={localizedActive.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121416] via-[#121416]/15 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                      <p className="text-xs text-[#cbd5e1] max-w-lg">
                        {localizedActive.howToUse}
                      </p>
                      <button
                        type="button"
                        onClick={() => setMediaMode('video')}
                        className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold shrink-0 cursor-pointer hover:bg-[#10b981] transition-colors"
                      >
                        {t('equipment.openVideoBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* İçerik Sekmeleri */}
              <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'muscles', label: t('equipment.tabMuscles') },
                      { id: 'setup', label: t('equipment.tabSetup') },
                      { id: 'technique', label: t('equipment.tabTechnique') },
                      { id: 'levels', label: t('equipment.tabLevels') },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInspectorTab(tab.id)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        inspectorTab === tab.id
                          ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                          : 'bg-[#181b1e] border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {inspectorTab === 'muscles' && (
                  <div className="space-y-4">
                    <MuscleAnatomyDiagram
                      primary={localizedActive.muscleActivation.primary}
                      secondary={localizedActive.muscleActivation.secondary}
                      primaryLabels={localizedActive.muscleActivation.primaryLabels}
                      secondaryLabels={localizedActive.muscleActivation.secondaryLabels}
                      summary={localizedActive.muscleActivation.summary}
                      activeFilter={selectedMuscle}
                      onFilterByMuscle={handleSelectMuscle}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                      <div className="p-3 rounded-lg bg-[#16191c] border border-white/[0.06]">
                        <span className="text-[#94a3b8] block mb-1">
                          {t('equipment.targetMusclesLabel')}
                        </span>
                        <span className="text-[#e2e8f0] font-semibold">
                          {localizedActive.targetMuscle}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-[#16191c] border border-white/[0.06]">
                        <span className="text-[#94a3b8] block mb-1">
                          {t('equipment.recommendedSetsLabel')}
                        </span>
                        <span className="text-[#e2e8f0] font-semibold tabular-nums">
                          {localizedActive.sets}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-[#16191c] border border-white/[0.06]">
                        <span className="text-[#94a3b8] block mb-1">
                          {t('equipment.avgDurationLabel')}
                        </span>
                        <span className="text-[#e2e8f0] font-semibold tabular-nums">
                          {localizedActive.duration}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === 'setup' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#e2e8f0]">
                      <SlidersHorizontal className="w-4 h-4 text-[#00ff66]" />
                      <span>{t('equipment.setupAndPrepTitle')}</span>
                    </div>
                    <div className="space-y-2.5">
                      {localizedActive.setupSteps.map((step, index) => (
                        <div
                          key={step}
                          className="flex items-start gap-3 p-3 rounded-xl bg-[#16191c] border border-white/[0.06]"
                        >
                          <span className="w-6 h-6 rounded-md bg-[#00ff66]/15 text-[#00ff66] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {index + 1}
                          </span>
                          <p className="text-xs text-[#cbd5e1] leading-relaxed">{step}</p>
                        </div>
                      ))}
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#16191c] border border-white/[0.06] space-y-1.5">
                      <div className="text-xs font-semibold text-[#00ff66]">
                        {t('equipment.safeUseTipTitle')}
                      </div>
                      <p className="text-xs text-[#94a3b8] leading-relaxed">
                        {localizedActive.safetyTip}
                      </p>
                    </div>
                  </div>
                )}

                {inspectorTab === 'technique' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-4 rounded-xl bg-[#16191c] border border-[#00ff66]/30 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00ff66]">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{localizedActive.techniqueComparison.correctTitle}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setMediaMode('video');
                              setFormMode('correct');
                            }}
                            className="text-[11px] font-semibold text-[#00ff66] hover:underline cursor-pointer shrink-0"
                          >
                            {t('equipment.watchCorrectBtn')}
                          </button>
                        </div>
                        <ul className="space-y-1.5 text-xs text-[#cbd5e1]">
                          {localizedActive.techniqueComparison.correctPoints.map((pt) => (
                            <li key={pt} className="flex items-start gap-2 leading-relaxed">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#00ff66] mt-1.5 shrink-0" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 rounded-xl bg-[#16191c] border border-amber-400/30 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{localizedActive.techniqueComparison.incorrectTitle}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setMediaMode('video');
                              setFormMode('incorrect');
                            }}
                            className="text-[11px] font-semibold text-amber-300 hover:underline cursor-pointer shrink-0"
                          >
                            {t('equipment.watchIncorrectBtn')}
                          </button>
                        </div>
                        <ul className="space-y-1.5 text-xs text-[#cbd5e1]">
                          {localizedActive.techniqueComparison.incorrectPoints.map((pt) => (
                            <li key={pt} className="flex items-start gap-2 leading-relaxed">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="bg-[#16191c] border border-white/[0.08] rounded-xl p-4 space-y-2.5">
                      <h4 className="text-xs font-semibold text-[#e2e8f0] uppercase tracking-wider">
                        {t('equipment.commonMistakesHeading')}
                      </h4>
                      <div className="divide-y divide-white/[0.06]">
                        {localizedActive.commonMistakes.map((item) => (
                          <div
                            key={item.mistake}
                            className="py-2.5 first:pt-0 last:pb-0 space-y-1 text-xs"
                          >
                            <p className="font-semibold text-amber-300">{item.mistake}</p>
                            <p className="text-[#94a3b8]">
                              <span className="text-[#cbd5e1] font-medium">
                                {t('equipment.riskPrefix')}
                              </span>
                              {item.whyRisky}
                            </p>
                            <p className="text-[#cbd5e1]">
                              <span className="text-[#00ff66] font-medium">
                                {t('equipment.fixPrefix')}
                              </span>
                              {item.fix}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === 'levels' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#e2e8f0]">
                        <Dumbbell className="w-4 h-4 text-[#00ff66]" />
                        <span>{t('equipment.levelPlanTitle')}</span>
                      </div>

                      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#16191c] border border-white/10">
                        {LEVELS.map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setSelectedLevel(lvl)}
                            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                              selectedLevel === lvl
                                ? 'bg-[#00ff66] text-[#121416]'
                                : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                            }`}
                          >
                            {t(`common.levels.${lvl}`, { defaultValue: lvl })}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[#16191c] border border-white/[0.06]">
                        <span className="text-[#94a3b8] block mb-1">
                          {t('equipment.setsRepsShort')}
                        </span>
                        <span className="text-[#e2e8f0] font-semibold tabular-nums">
                          {activeLevelGuide.setsReps}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#16191c] border border-white/[0.06]">
                        <span className="text-[#94a3b8] block mb-1">
                          {t('equipment.tempoLabel')}
                        </span>
                        <span className="text-[#e2e8f0] font-semibold tabular-nums">
                          {activeLevelGuide.tempo}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#16191c] border border-white/[0.06]">
                        <span className="text-[#94a3b8] block mb-1">
                          {t('equipment.weightGuidanceLabel')}
                        </span>
                        <span className="text-[#e2e8f0] font-semibold">
                          {activeLevelGuide.weightGuidance}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#16191c] border border-white/[0.06]">
                        <span className="text-[#94a3b8] block mb-1">
                          {t('equipment.restLabel')}
                        </span>
                        <span className="text-[#e2e8f0] font-semibold tabular-nums">
                          {activeLevelGuide.rest}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#16191c] border border-white/[0.06] text-xs text-[#cbd5e1] leading-relaxed">
                      <span className="text-[#00ff66] font-semibold">
                        {t('equipment.levelTipPrefix', {
                          level: t(`common.levels.${selectedLevel}`, {
                            defaultValue: selectedLevel,
                          }),
                        })}{' '}
                      </span>
                      {activeLevelGuide.tip}
                    </div>
                  </div>
                )}

                {/* Alt Favori & Tam Rehber Çubuğu */}
                <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs text-[#94a3b8]">
                    {favoriteIds.includes(activeEquipment.id)
                      ? t('equipment.savedInFavList')
                      : t('equipment.canSaveToFavList')}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAiFormCoachModal(localizedActive.name)}
                      {...getPrefetchHandlers('ai-modal')}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#181b1e] text-[#00ff66] border border-[#00ff66]/40 hover:bg-[#00ff66] hover:text-[#121416] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" />
                      <span>{t('equipment.askAiFormCoach')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalEquipment(activeEquipment)}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#181b1e] text-[#e2e8f0] border border-white/10 hover:border-[#00ff66]/50 hover:text-[#00ff66] transition-colors cursor-pointer"
                    >
                      {t('equipment.openFullVideoGuideBtn')}
                    </button>
                    <button
                      type="button"
                      disabled={togglingFavId === activeEquipment.id}
                      onClick={() => void handleToggleFavorite(activeEquipment)}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                        favoriteIds.includes(activeEquipment.id)
                          ? 'bg-[#1a1d20] text-[#00ff66] border border-[#00ff66]/50 hover:border-[#00ff66]'
                          : 'bg-[#00ff66] text-[#121416] hover:bg-[#10b981]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>
                        {favoriteIds.includes(activeEquipment.id)
                          ? t('equipment.savedInFavRemoveBtn')
                          : t('equipment.addToMyFavBtn')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <EquipmentVideoGuideModal
        equipment={modalEquipment}
        isFavorite={modalEquipment ? favoriteIds.includes(modalEquipment.id) : false}
        togglingFav={modalEquipment ? togglingFavId === modalEquipment.id : false}
        onToggleFavorite={(item) => void handleToggleFavorite(item)}
        onAskAiFormCoach={openAiFormCoachModal}
        onClose={() => setModalEquipment(null)}
      />
    </section>
  );
}
