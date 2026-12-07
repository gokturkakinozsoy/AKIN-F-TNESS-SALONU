import React, { useState } from 'react';
import { Filter, HeartPulse } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MuscleRegionId } from '../../types/fitness';
import {
  mapMuscleRegionToFilter,
  MUSCLE_REGION_META,
} from '../../utils/muscleMapHelpers';
import type { MuscleFilter } from '../../utils/urlQuerySync';

interface MuscleAnatomyDiagramProps {
  primary: MuscleRegionId[];
  secondary: MuscleRegionId[];
  primaryLabels: string[];
  secondaryLabels: string[];
  summary: string;
  activeFilter?: MuscleFilter;
  onFilterByMuscle?: (filter: MuscleFilter) => void;
}

export default function MuscleAnatomyDiagram({
  primary,
  secondary,
  primaryLabels,
  secondaryLabels,
  summary,
  activeFilter,
  onFilterByMuscle,
}: MuscleAnatomyDiagramProps) {
  const { t } = useTranslation();
  const [inspectedRegion, setInspectedRegion] = useState<MuscleRegionId | null>(
    null
  );

  const getMuscleFill = (region: MuscleRegionId) => {
    const isInspected = inspectedRegion === region;
    if (primary.includes(region)) {
      return {
        fill: isInspected ? 'rgba(0, 255, 102, 0.92)' : 'rgba(0, 255, 102, 0.72)',
        stroke: isInspected ? '#ffffff' : '#00ff66',
        strokeWidth: isInspected ? 2 : 1.4,
      };
    }
    if (secondary.includes(region)) {
      return {
        fill: isInspected ? 'rgba(34, 211, 238, 0.78)' : 'rgba(34, 211, 238, 0.52)',
        stroke: isInspected ? '#ffffff' : '#22d3ee',
        strokeWidth: isInspected ? 1.8 : 1.2,
      };
    }
    return {
      fill: isInspected ? 'rgba(148, 163, 184, 0.34)' : 'rgba(148, 163, 184, 0.14)',
      stroke: isInspected ? '#cbd5e1' : 'rgba(148, 163, 184, 0.28)',
      strokeWidth: isInspected ? 1.5 : 0.9,
    };
  };

  const handleActivateRegion = (region: MuscleRegionId) => {
    setInspectedRegion((prev) => (prev === region ? null : region));
  };

  const bindRegion = (region: MuscleRegionId) => {
    const meta = MUSCLE_REGION_META[region];
    const regionLabel = t(meta.i18nKey, { defaultValue: meta.defaultLabel });
    const roleLabel = primary.includes(region)
      ? t('equipment.primaryTarget')
      : secondary.includes(region)
      ? t('equipment.secondarySupport')
      : t('equipment.inactiveMuscleRole');

    return {
      role: 'button' as const,
      tabIndex: 0,
      'aria-pressed': inspectedRegion === region,
      'aria-label': `${regionLabel} — ${roleLabel}`,
      className: 'cursor-pointer outline-none',
      onClick: () => handleActivateRegion(region),
      onMouseEnter: () => setInspectedRegion(region),
      onFocus: () => setInspectedRegion(region),
      onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivateRegion(region);
        } else if (e.key === 'Escape') {
          setInspectedRegion(null);
        }
      },
    };
  };

  const hasCardio =
    primary.includes('cardio') || secondary.includes('cardio');

  const inspectedMeta = inspectedRegion
    ? MUSCLE_REGION_META[inspectedRegion]
    : null;
  const inspectedRole = inspectedRegion
    ? primary.includes(inspectedRegion)
      ? 'primary'
      : secondary.includes(inspectedRegion)
      ? 'secondary'
      : 'inactive'
    : null;
  const mappedFilter = inspectedRegion
    ? mapMuscleRegionToFilter(inspectedRegion)
    : null;

  return (
    <div className="bg-[#16191c] border border-white/[0.08] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-[#e2e8f0]">
          {t('equipment.muscleMapTitle')}
        </h4>
        <div className="flex items-center gap-4 text-[11px] text-[#94a3b8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#00ff66]" />
            <span>{t('equipment.primaryTarget')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400" />
            <span>{t('equipment.secondarySupport')}</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Ön & Arka Anatomi SVG */}
        <div className="md:col-span-6 grid grid-cols-2 gap-3 bg-[#121416] border border-white/[0.06] rounded-xl p-3">
          {/* Ön Görünüm */}
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-medium text-[#94a3b8] mb-1">
              {t('equipment.frontView')}
            </span>
            <svg
              viewBox="0 0 140 250"
              className="w-full max-w-[125px] h-auto select-none"
              role="group"
              aria-label={t('equipment.frontViewAria')}
            >
              {/* Baş ve Boyun */}
              <circle
                cx="70"
                cy="24"
                r="13"
                fill="rgba(148,163,184,0.16)"
                stroke="rgba(148,163,184,0.35)"
                strokeWidth="1"
              />
              <rect
                x="64"
                y="37"
                width="12"
                height="9"
                rx="3"
                fill="rgba(148,163,184,0.14)"
              />

              {/* Omuzlar (Ön Deltoid) */}
              <g {...bindRegion('shoulders')}>
                <ellipse cx="44" cy="57" rx="10" ry="8" {...getMuscleFill('shoulders')} />
                <ellipse cx="96" cy="57" rx="10" ry="8" {...getMuscleFill('shoulders')} />
              </g>

              {/* Göğüs (Pektoral) */}
              <g {...bindRegion('chest')}>
                <path
                  d="M49 52 Q70 57 91 52 L89 77 Q70 81 51 77 Z"
                  {...getMuscleFill('chest')}
                />
              </g>

              {/* Kardiyo Kalp İkonu (Eğer kardiyo aktifse) */}
              {hasCardio && (
                <g {...bindRegion('cardio')}>
                  <circle
                    cx="77"
                    cy="64"
                    r="5.5"
                    fill="rgba(244, 63, 94, 0.85)"
                    stroke={inspectedRegion === 'cardio' ? '#ffffff' : '#fda4af'}
                    strokeWidth={inspectedRegion === 'cardio' ? 1.8 : 1.2}
                  />
                </g>
              )}

              {/* Karın / Core */}
              <g {...bindRegion('core')}>
                <rect
                  x="55"
                  y="80"
                  width="30"
                  height="38"
                  rx="6"
                  {...getMuscleFill('core')}
                />
              </g>

              {/* Biceps (Ön Kol Üst) */}
              <g {...bindRegion('biceps')}>
                <ellipse cx="36" cy="82" rx="7" ry="16" {...getMuscleFill('biceps')} />
                <ellipse cx="104" cy="82" rx="7" ry="16" {...getMuscleFill('biceps')} />
              </g>

              {/* Alt Kol (Nötr) */}
              <rect
                x="28"
                y="101"
                width="10"
                height="28"
                rx="4"
                fill="rgba(148,163,184,0.13)"
                stroke="rgba(148,163,184,0.25)"
              />
              <rect
                x="102"
                y="101"
                width="10"
                height="28"
                rx="4"
                fill="rgba(148,163,184,0.13)"
                stroke="rgba(148,163,184,0.25)"
              />

              {/* Kalça Çerçevesi */}
              <path
                d="M52 121 L88 121 L92 137 L48 137 Z"
                fill="rgba(148,163,184,0.12)"
                stroke="rgba(148,163,184,0.25)"
              />

              {/* Quadriceps (Ön Bacak) */}
              <g {...bindRegion('quads')}>
                <path
                  d="M48 139 L67 139 L64 190 L50 190 Z"
                  {...getMuscleFill('quads')}
                />
                <path
                  d="M73 139 L92 139 L90 190 L76 190 Z"
                  {...getMuscleFill('quads')}
                />
              </g>

              {/* Ön Alt Bacak / Baldır kenar */}
              <g {...bindRegion('calves')}>
                <path
                  d="M51 196 L64 196 L61 236 L53 236 Z"
                  {...getMuscleFill('calves')}
                />
                <path
                  d="M76 196 L89 196 L87 236 L79 236 Z"
                  {...getMuscleFill('calves')}
                />
              </g>
            </svg>
          </div>

          {/* Arka Görünüm */}
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-medium text-[#94a3b8] mb-1">
              {t('equipment.backView')}
            </span>
            <svg
              viewBox="0 0 140 250"
              className="w-full max-w-[125px] h-auto select-none"
              role="group"
              aria-label={t('equipment.backViewAria')}
            >
              {/* Baş ve Boyun */}
              <circle
                cx="70"
                cy="24"
                r="13"
                fill="rgba(148,163,184,0.16)"
                stroke="rgba(148,163,184,0.35)"
                strokeWidth="1"
              />
              <rect
                x="64"
                y="37"
                width="12"
                height="9"
                rx="3"
                fill="rgba(148,163,184,0.14)"
              />

              {/* Arka Omuz */}
              <g {...bindRegion('shoulders')}>
                <ellipse cx="44" cy="57" rx="10" ry="8" {...getMuscleFill('shoulders')} />
                <ellipse cx="96" cy="57" rx="10" ry="8" {...getMuscleFill('shoulders')} />
              </g>

              {/* Üst Sırt / Trapez & Romboid */}
              <g {...bindRegion('upper-back')}>
                <path
                  d="M52 46 L88 46 L84 72 L56 72 Z"
                  {...getMuscleFill('upper-back')}
                />
              </g>

              {/* Kanatlar (Latissimus Dorsi) */}
              <g {...bindRegion('lats')}>
                <path
                  d="M47 58 L56 73 L64 98 L49 92 Z"
                  {...getMuscleFill('lats')}
                />
                <path
                  d="M93 58 L84 73 L76 98 L91 92 Z"
                  {...getMuscleFill('lats')}
                />
              </g>

              {/* Alt Sırt / Bel */}
              <g {...bindRegion('lower-back')}>
                <rect
                  x="58"
                  y="95"
                  width="24"
                  height="22"
                  rx="4"
                  {...getMuscleFill('lower-back')}
                />
              </g>

              {/* Triceps (Arka Kol) */}
              <g {...bindRegion('triceps')}>
                <ellipse cx="36" cy="82" rx="7" ry="16" {...getMuscleFill('triceps')} />
                <ellipse cx="104" cy="82" rx="7" ry="16" {...getMuscleFill('triceps')} />
              </g>

              {/* Önkol */}
              <rect
                x="28"
                y="101"
                width="10"
                height="28"
                rx="4"
                fill="rgba(148,163,184,0.13)"
                stroke="rgba(148,163,184,0.25)"
              />
              <rect
                x="102"
                y="101"
                width="10"
                height="28"
                rx="4"
                fill="rgba(148,163,184,0.13)"
                stroke="rgba(148,163,184,0.25)"
              />

              {/* Kalça (Gluteus) */}
              <g {...bindRegion('glutes')}>
                <ellipse cx="59" cy="131" rx="11" ry="12" {...getMuscleFill('glutes')} />
                <ellipse cx="81" cy="131" rx="11" ry="12" {...getMuscleFill('glutes')} />
              </g>

              {/* Arka Bacak (Hamstring) */}
              <g {...bindRegion('hamstrings')}>
                <path
                  d="M48 145 L67 145 L64 190 L51 190 Z"
                  {...getMuscleFill('hamstrings')}
                />
                <path
                  d="M73 145 L92 145 L89 190 L76 190 Z"
                  {...getMuscleFill('hamstrings')}
                />
              </g>

              {/* Baldır (Calves) */}
              <g {...bindRegion('calves')}>
                <ellipse cx="58" cy="212" rx="7" ry="17" {...getMuscleFill('calves')} />
                <ellipse cx="82" cy="212" rx="7" ry="17" {...getMuscleFill('calves')} />
              </g>
            </svg>
          </div>
        </div>

        {/* Kas Detay Açıklaması */}
        <div className="md:col-span-6 space-y-3">
          {inspectedMeta && inspectedRole && (
            <div
              role="status"
              className="rounded-lg bg-[#121416] border border-white/[0.08] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-semibold text-[#e2e8f0] block">
                  {t(inspectedMeta.i18nKey, {
                    defaultValue: inspectedMeta.defaultLabel,
                  })}
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    inspectedRole === 'primary'
                      ? 'text-[#00ff66]'
                      : inspectedRole === 'secondary'
                      ? 'text-cyan-300'
                      : 'text-[#94a3b8]'
                  }`}
                >
                  {inspectedRole === 'primary'
                    ? t('equipment.primaryTarget')
                    : inspectedRole === 'secondary'
                    ? t('equipment.secondarySupport')
                    : t('equipment.inactiveMuscleRole')}
                </span>
              </div>
              {onFilterByMuscle && mappedFilter && (
                <button
                  type="button"
                  onClick={() =>
                    onFilterByMuscle(
                      activeFilter === mappedFilter ? 'Tümü' : mappedFilter
                    )
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00ff66] hover:underline cursor-pointer"
                >
                  <Filter className="w-3 h-3" />
                  <span>
                    {activeFilter === mappedFilter
                      ? t('equipment.resetFiltersBtn')
                      : t('equipment.filterStationsByMuscleBtn')}
                  </span>
                </button>
              )}
            </div>
          )}

          <p className="text-xs text-[#94a3b8] leading-relaxed">{summary}</p>

          <div>
            <p className="text-[11px] font-semibold text-[#00ff66] mb-1">
              {t('equipment.primaryActiveMuscles')}
            </p>
            <ul className="space-y-1 text-xs text-[#e2e8f0]">
              {primaryLabels.map((lbl) => (
                <li key={lbl} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00ff66] shrink-0" />
                  <span>{lbl}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-cyan-300 mb-1">
              {t('equipment.secondaryActiveMuscles')}
            </p>
            <ul className="space-y-1 text-xs text-[#cbd5e1]">
              {secondaryLabels.map((lbl) => (
                <li key={lbl} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                  <span>{lbl}</span>
                </li>
              ))}
            </ul>
          </div>

          {hasCardio && (
            <div className="pt-1 flex items-center gap-2 text-xs text-rose-300">
              <HeartPulse className="w-4 h-4 shrink-0" />
              <span>{t('equipment.highCardioParticipation')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

