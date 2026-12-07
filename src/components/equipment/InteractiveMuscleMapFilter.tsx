import React, { useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getLocalizedEquipmentList } from '../../data/equipmentLocalized';
import type { GoalId, MuscleRegionId } from '../../types/fitness';
import {
  ALL_INTERACTIVE_REGIONS,
  getEquipmentForMuscleRegion,
  isRegionHighlightedByFilter,
  mapMuscleRegionToFilter,
  MUSCLE_REGION_META,
} from '../../utils/muscleMapHelpers';
import { MUSCLE_FILTER_CHIPS, type MuscleFilter } from '../../utils/urlQuerySync';

interface InteractiveMuscleMapFilterProps {
  selectedMuscle: MuscleFilter;
  effectiveGoal: GoalId;
  onSelectMuscle: (muscle: MuscleFilter) => void;
  onClose?: () => void;
}

export default function InteractiveMuscleMapFilter({
  selectedMuscle,
  effectiveGoal,
  onSelectMuscle,
  onClose,
}: InteractiveMuscleMapFilterProps) {
  const { t, i18n } = useTranslation();
  const [hoveredRegion, setHoveredRegion] = useState<MuscleRegionId | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<MuscleRegionId | null>(null);
  const regionRefs = useRef<Partial<Record<string, SVGGElement | null>>>({});

  const localizedStations = useMemo(
    () =>
      getLocalizedEquipmentList(i18n.language).filter((eq) =>
        eq.goal.includes(effectiveGoal)
      ),
    [effectiveGoal, i18n.language]
  );

  const activeRegion: MuscleRegionId | null = useMemo(() => {
    if (hoveredRegion) return hoveredRegion;
    if (
      selectedRegion &&
      selectedMuscle !== 'Tümü' &&
      mapMuscleRegionToFilter(selectedRegion) === selectedMuscle
    ) {
      return selectedRegion;
    }
    return null;
  }, [hoveredRegion, selectedMuscle, selectedRegion]);

  const handleToggleRegion = (region: MuscleRegionId) => {
    const targetFilter = mapMuscleRegionToFilter(region);
    if (selectedMuscle === targetFilter && selectedRegion === region) {
      setSelectedRegion(null);
      onSelectMuscle('Tümü');
      return;
    }
    if (selectedMuscle === targetFilter && !selectedRegion) {
      setSelectedRegion(null);
      onSelectMuscle('Tümü');
      return;
    }
    setSelectedRegion(region);
    onSelectMuscle(targetFilter);
  };

  const handleRegionKeyDown = (
    e: React.KeyboardEvent<SVGGElement>,
    region: MuscleRegionId,
    viewPrefix: 'front' | 'back'
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggleRegion(region);
      return;
    }
    const idx = ALL_INTERACTIVE_REGIONS.indexOf(region);
    if (idx === -1) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next =
        ALL_INTERACTIVE_REGIONS[(idx + 1) % ALL_INTERACTIVE_REGIONS.length];
      const nextKey = `${viewPrefix}:${next}`;
      const fallbackKey = next === 'upper-back' || next === 'lats' || next === 'lower-back' || next === 'triceps' || next === 'glutes' || next === 'hamstrings'
        ? `back:${next}`
        : `front:${next}`;
      (regionRefs.current[nextKey] ?? regionRefs.current[fallbackKey])?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev =
        ALL_INTERACTIVE_REGIONS[
          (idx - 1 + ALL_INTERACTIVE_REGIONS.length) %
            ALL_INTERACTIVE_REGIONS.length
        ];
      const prevKey = `${viewPrefix}:${prev}`;
      const fallbackKey = prev === 'upper-back' || prev === 'lats' || prev === 'lower-back' || prev === 'triceps' || prev === 'glutes' || prev === 'hamstrings'
        ? `back:${prev}`
        : `front:${prev}`;
      (regionRefs.current[prevKey] ?? regionRefs.current[fallbackKey])?.focus();
    }
  };

  const getRegionStyle = (region: MuscleRegionId) => {
    const isExactActive =
      selectedRegion === region &&
      selectedMuscle === mapMuscleRegionToFilter(region);
    const isGroupHighlighted = isRegionHighlightedByFilter(
      region,
      selectedMuscle
    );
    const isHovered = hoveredRegion === region;

    if (isExactActive) {
      return {
        fill: 'rgba(0, 255, 102, 0.78)',
        stroke: '#00ff66',
        strokeWidth: 1.8,
      };
    }
    if (isGroupHighlighted) {
      return {
        fill: 'rgba(0, 255, 102, 0.45)',
        stroke: '#00ff66',
        strokeWidth: 1.4,
      };
    }
    if (isHovered) {
      return {
        fill: 'rgba(56, 189, 248, 0.5)',
        stroke: '#38bdf8',
        strokeWidth: 1.5,
      };
    }
    return {
      fill: 'rgba(148, 163, 184, 0.16)',
      stroke: 'rgba(148, 163, 184, 0.34)',
      strokeWidth: 1,
    };
  };

  const bindInteractiveRegion = (
    region: MuscleRegionId,
    viewPrefix: 'front' | 'back'
  ) => {
    const meta = MUSCLE_REGION_META[region];
    const regionLabel = t(meta.i18nKey, { defaultValue: meta.defaultLabel });
    const chipMeta = MUSCLE_FILTER_CHIPS.find((c) => c.id === meta.filterGroup);
    const groupLabel = chipMeta
      ? t(
          chipMeta.id === 'Tümü'
            ? chipMeta.i18nKey
            : `equipment.${chipMeta.i18nKey}`,
          { defaultValue: chipMeta.defaultLabel }
        )
      : meta.filterGroup;
    const isPressed = isRegionHighlightedByFilter(region, selectedMuscle);

    return {
      ref: (el: SVGGElement | null) => {
        regionRefs.current[`${viewPrefix}:${region}`] = el;
      },
      role: 'button' as const,
      tabIndex: 0,
      'aria-pressed': isPressed,
      'aria-label': t('equipment.bodyMapRegionAria', {
        region: regionLabel,
        group: groupLabel,
      }),
      className:
        'cursor-pointer outline-none focus-visible:opacity-100 transition-opacity',
      onClick: () => handleToggleRegion(region),
      onMouseEnter: () => setHoveredRegion(region),
      onMouseLeave: () =>
        setHoveredRegion((prev) => (prev === region ? null : prev)),
      onFocus: () => setHoveredRegion(region),
      onBlur: () =>
        setHoveredRegion((prev) => (prev === region ? null : prev)),
      onKeyDown: (e: React.KeyboardEvent<SVGGElement>) =>
        handleRegionKeyDown(e, region, viewPrefix),
    };
  };

  const inspectedRegionMeta = activeRegion ? MUSCLE_REGION_META[activeRegion] : null;
  const inspectedStations = useMemo(() => {
    if (!activeRegion) return [];
    const byGoal = getEquipmentForMuscleRegion(activeRegion, localizedStations);
    if (byGoal.length > 0) return byGoal;
    return getEquipmentForMuscleRegion(
      activeRegion,
      getLocalizedEquipmentList(i18n.language)
    );
  }, [activeRegion, i18n.language, localizedStations]);

  const inspectedGroupLabel = useMemo(() => {
    if (!inspectedRegionMeta) return '';
    const chip = MUSCLE_FILTER_CHIPS.find(
      (c) => c.id === inspectedRegionMeta.filterGroup
    );
    return chip
      ? t(
          chip.id === 'Tümü' ? chip.i18nKey : `equipment.${chip.i18nKey}`,
          { defaultValue: chip.defaultLabel }
        )
      : inspectedRegionMeta.filterGroup;
  }, [inspectedRegionMeta, t]);

  return (
    <div
      id="interactive-muscle-map-filter"
      className="pt-3 mt-1 border-t border-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
    >
      {/* Ön ve Arka SVG Vücut Haritası */}
      <div className="lg:col-span-6 grid grid-cols-2 gap-3 bg-[#181b1e] border border-white/[0.08] rounded-xl p-3.5">
        {/* Ön Görünüm */}
        <div className="flex flex-col items-center">
          <span className="text-[11px] font-semibold text-[#cbd5e1] mb-1.5">
            {t('equipment.frontView')}
          </span>
          <svg
            viewBox="0 0 140 250"
            className="w-full max-w-[132px] h-auto select-none"
            role="group"
            aria-label={t('equipment.interactiveFrontAria')}
          >
            <circle
              cx="70"
              cy="24"
              r="13"
              fill="rgba(148,163,184,0.14)"
              stroke="rgba(148,163,184,0.3)"
              strokeWidth="1"
            />
            <rect
              x="64"
              y="37"
              width="12"
              height="9"
              rx="3"
              fill="rgba(148,163,184,0.12)"
            />

            <g {...bindInteractiveRegion('shoulders', 'front')}>
              <ellipse
                cx="44"
                cy="57"
                rx="11"
                ry="9"
                {...getRegionStyle('shoulders')}
              />
              <ellipse
                cx="96"
                cy="57"
                rx="11"
                ry="9"
                {...getRegionStyle('shoulders')}
              />
            </g>

            <g {...bindInteractiveRegion('chest', 'front')}>
              <path
                d="M49 52 Q70 57 91 52 L89 77 Q70 81 51 77 Z"
                {...getRegionStyle('chest')}
              />
            </g>

            <g {...bindInteractiveRegion('cardio', 'front')}>
              <circle
                cx="78"
                cy="64"
                r="7"
                fill={
                  hoveredRegion === 'cardio' ||
                  isRegionHighlightedByFilter('cardio', selectedMuscle)
                    ? 'rgba(244, 63, 94, 0.9)'
                    : 'rgba(244, 63, 94, 0.45)'
                }
                stroke={
                  hoveredRegion === 'cardio' ||
                  selectedRegion === 'cardio'
                    ? '#fda4af'
                    : 'rgba(253, 164, 175, 0.6)'
                }
                strokeWidth="1.3"
              />
            </g>

            <g {...bindInteractiveRegion('core', 'front')}>
              <rect
                x="55"
                y="80"
                width="30"
                height="38"
                rx="6"
                {...getRegionStyle('core')}
              />
            </g>

            <g {...bindInteractiveRegion('biceps', 'front')}>
              <ellipse
                cx="36"
                cy="82"
                rx="8"
                ry="16"
                {...getRegionStyle('biceps')}
              />
              <ellipse
                cx="104"
                cy="82"
                rx="8"
                ry="16"
                {...getRegionStyle('biceps')}
              />
            </g>

            <rect
              x="28"
              y="101"
              width="10"
              height="28"
              rx="4"
              fill="rgba(148,163,184,0.1)"
              stroke="rgba(148,163,184,0.22)"
            />
            <rect
              x="102"
              y="101"
              width="10"
              height="28"
              rx="4"
              fill="rgba(148,163,184,0.1)"
              stroke="rgba(148,163,184,0.22)"
            />
            <path
              d="M52 121 L88 121 L92 137 L48 137 Z"
              fill="rgba(148,163,184,0.1)"
              stroke="rgba(148,163,184,0.22)"
            />

            <g {...bindInteractiveRegion('quads', 'front')}>
              <path
                d="M48 139 L67 139 L64 190 L50 190 Z"
                {...getRegionStyle('quads')}
              />
              <path
                d="M73 139 L92 139 L90 190 L76 190 Z"
                {...getRegionStyle('quads')}
              />
            </g>

            <g {...bindInteractiveRegion('calves', 'front')}>
              <path
                d="M51 196 L64 196 L61 236 L53 236 Z"
                {...getRegionStyle('calves')}
              />
              <path
                d="M76 196 L89 196 L87 236 L79 236 Z"
                {...getRegionStyle('calves')}
              />
            </g>
          </svg>
        </div>

        {/* Arka Görünüm */}
        <div className="flex flex-col items-center">
          <span className="text-[11px] font-semibold text-[#cbd5e1] mb-1.5">
            {t('equipment.backView')}
          </span>
          <svg
            viewBox="0 0 140 250"
            className="w-full max-w-[132px] h-auto select-none"
            role="group"
            aria-label={t('equipment.interactiveBackAria')}
          >
            <circle
              cx="70"
              cy="24"
              r="13"
              fill="rgba(148,163,184,0.14)"
              stroke="rgba(148,163,184,0.3)"
              strokeWidth="1"
            />
            <rect
              x="64"
              y="37"
              width="12"
              height="9"
              rx="3"
              fill="rgba(148,163,184,0.12)"
            />

            <g {...bindInteractiveRegion('shoulders', 'back')}>
              <ellipse
                cx="44"
                cy="57"
                rx="11"
                ry="9"
                {...getRegionStyle('shoulders')}
              />
              <ellipse
                cx="96"
                cy="57"
                rx="11"
                ry="9"
                {...getRegionStyle('shoulders')}
              />
            </g>

            <g {...bindInteractiveRegion('upper-back', 'back')}>
              <path
                d="M52 46 L88 46 L84 72 L56 72 Z"
                {...getRegionStyle('upper-back')}
              />
            </g>

            <g {...bindInteractiveRegion('lats', 'back')}>
              <path
                d="M47 58 L56 73 L64 98 L49 92 Z"
                {...getRegionStyle('lats')}
              />
              <path
                d="M93 58 L84 73 L76 98 L91 92 Z"
                {...getRegionStyle('lats')}
              />
            </g>

            <g {...bindInteractiveRegion('lower-back', 'back')}>
              <rect
                x="58"
                y="95"
                width="24"
                height="22"
                rx="4"
                {...getRegionStyle('lower-back')}
              />
            </g>

            <g {...bindInteractiveRegion('triceps', 'back')}>
              <ellipse
                cx="36"
                cy="82"
                rx="8"
                ry="16"
                {...getRegionStyle('triceps')}
              />
              <ellipse
                cx="104"
                cy="82"
                rx="8"
                ry="16"
                {...getRegionStyle('triceps')}
              />
            </g>

            <rect
              x="28"
              y="101"
              width="10"
              height="28"
              rx="4"
              fill="rgba(148,163,184,0.1)"
              stroke="rgba(148,163,184,0.22)"
            />
            <rect
              x="102"
              y="101"
              width="10"
              height="28"
              rx="4"
              fill="rgba(148,163,184,0.1)"
              stroke="rgba(148,163,184,0.22)"
            />

            <g {...bindInteractiveRegion('glutes', 'back')}>
              <ellipse
                cx="59"
                cy="131"
                rx="11"
                ry="12"
                {...getRegionStyle('glutes')}
              />
              <ellipse
                cx="81"
                cy="131"
                rx="11"
                ry="12"
                {...getRegionStyle('glutes')}
              />
            </g>

            <g {...bindInteractiveRegion('hamstrings', 'back')}>
              <path
                d="M48 145 L67 145 L64 190 L51 190 Z"
                {...getRegionStyle('hamstrings')}
              />
              <path
                d="M73 145 L92 145 L89 190 L76 190 Z"
                {...getRegionStyle('hamstrings')}
              />
            </g>

            <g {...bindInteractiveRegion('calves', 'back')}>
              <ellipse
                cx="58"
                cy="212"
                rx="8"
                ry="17"
                {...getRegionStyle('calves')}
              />
              <ellipse
                cx="82"
                cy="212"
                rx="8"
                ry="17"
                {...getRegionStyle('calves')}
              />
            </g>
          </svg>
        </div>
      </div>

      {/* Sağ Taraf: Seçilen / Vurgulanan Kas Bilgisi & Hızlı Açıklama */}
      <div className="lg:col-span-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#00ff66]">
              {t('equipment.bodyMapSelectorTitle')}
            </p>
            <p className="text-xs text-[#94a3b8] mt-0.5 leading-relaxed">
              {t('equipment.bodyMapSelectorDesc')}
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
            >
              {t('common.hide')}
            </button>
          )}
        </div>

        <div className="rounded-xl bg-[#181b1e] border border-white/[0.08] p-4 space-y-2.5">
          {inspectedRegionMeta ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#e2e8f0]">
                  {t(inspectedRegionMeta.i18nKey, {
                    defaultValue: inspectedRegionMeta.defaultLabel,
                  })}
                </span>
                <span className="text-xs font-semibold text-[#00ff66] tabular-nums">
                  {inspectedGroupLabel} ·{' '}
                  {t('equipment.bodyMapStationCount', {
                    count: inspectedStations.length,
                  })}
                </span>
              </div>
              {inspectedStations.length > 0 && (
                <p className="text-xs text-[#cbd5e1] leading-relaxed">
                  {inspectedStations.map((st) => st.name).join(' · ')}
                </p>
              )}
            </>
          ) : (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#e2e8f0]">
                {t('equipment.bodyMapIdleTitle')}
              </p>
              <p className="text-xs text-[#94a3b8] leading-relaxed">
                {t('equipment.bodyMapIdleHint')}
              </p>
            </div>
          )}

          {selectedMuscle !== 'Tümü' && (
            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs">
              <span className="text-[#94a3b8]">
                {t('equipment.bodyMapActiveFilterLabel')}{' '}
                <strong className="text-[#00ff66]">
                  {(() => {
                    const activeChip = MUSCLE_FILTER_CHIPS.find(
                      (c) => c.id === selectedMuscle
                    );
                    if (!activeChip) return t('common.all');
                    return t(
                      activeChip.id === 'Tümü'
                        ? activeChip.i18nKey
                        : `equipment.${activeChip.i18nKey}`,
                      { defaultValue: activeChip.defaultLabel }
                    );
                  })()}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedRegion(null);
                  onSelectMuscle('Tümü');
                }}
                className="inline-flex items-center gap-1 text-[#00ff66] font-semibold hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t('equipment.resetFiltersBtn')}</span>
              </button>
            </div>
          )}
        </div>

        <p className="text-[11px] text-[#94a3b8]">
          {t('equipment.bodyMapKeyboardHint')}
        </p>
      </div>
    </div>
  );
}
