import React from 'react';
import { Activity, ArrowRight, Clock, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GymOccupancyDoc } from '../../types/fitness';
import { getOccupancyStatusMeta } from '../../services/gymClassService';
import { getPrefetchHandlers } from '../../utils/routePrefetch';

interface OccupancyGaugeCardProps {
  occupancy: GymOccupancyDoc;
  variant?: 'full' | 'compact';
  onOpenClasses?: () => void;
}

const TYPICAL_HOURLY_PATTERN = [
  { hour: '08:00', pct: 24 },
  { hour: '10:00', pct: 38 },
  { hour: '12:00', pct: 52 },
  { hour: '14:00', pct: 35 },
  { hour: '16:00', pct: 58 },
  { hour: '18:00', pct: 86 },
  { hour: '20:00', pct: 74 },
  { hour: '22:00', pct: 28 },
];

export default function OccupancyGaugeCard({
  occupancy,
  variant = 'full',
  onOpenClasses,
}: OccupancyGaugeCardProps) {
  const { t } = useTranslation();
  const meta = getOccupancyStatusMeta(occupancy.currentCount, occupancy.maxCapacity);

  if (variant === 'compact') {
    return (
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e2e8f0]">
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ backgroundColor: meta.accentColor }}
              />
              {t('classes.occupancyCompactTitle')}
            </span>
            <span
              className="text-xs font-semibold px-2 py-0.5 rounded border border-white/[0.08]"
              style={{ color: meta.accentColor }}
            >
              {t(`admin.classes.occupancyStatus.${meta.label}`, {
                defaultValue: meta.label,
              })}{' '}
              · %{meta.pct}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[#121416] border border-white/[0.06] overflow-hidden">
            <div
              className="h-full transition-all duration-500 rounded-full"
              style={{
                width: `${Math.max(4, meta.pct)}%`,
                backgroundColor: meta.accentColor,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8]">
            <span className="tabular-nums font-medium text-[#e2e8f0]">
              {t('classes.occupancyActiveInside', {
                current: occupancy.currentCount,
                max: occupancy.maxCapacity,
              })}
            </span>
            <span>
              {t(`classes.occupancyStatusDesc.${meta.label}`, {
                defaultValue: meta.description,
              })}
            </span>
          </div>
        </div>

        {onOpenClasses && (
          <button
            type="button"
            onClick={onOpenClasses}
            {...getPrefetchHandlers('classes')}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#121416] text-[#e2e8f0] border border-white/[0.12] rounded-lg hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>{t('nav.classes')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 sm:p-7 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#00ff66]">
              <Activity className="w-4 h-4" />
              {t('classes.occupancyFullTitle')}
            </span>
            <span
              className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#121416] border border-white/[0.08]"
              style={{ color: meta.accentColor }}
            >
              {t(`admin.classes.occupancyStatus.${meta.label}`, {
                defaultValue: meta.label,
              })}
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span
              className="font-display text-4xl sm:text-5xl font-bold tabular-nums"
              style={{ color: meta.accentColor }}
            >
              %{meta.pct}
            </span>
            <span className="text-sm text-[#94a3b8] tabular-nums">
              {t('classes.occupancyCapacity', {
                current: occupancy.currentCount,
                max: occupancy.maxCapacity,
              })}
            </span>
          </div>

          <div className="w-full h-3.5 rounded-full bg-[#121416] border border-white/[0.06] overflow-hidden">
            <div
              className="h-full transition-all duration-500 rounded-full"
              style={{
                width: `${Math.max(4, meta.pct)}%`,
                backgroundColor: meta.accentColor,
              }}
            />
          </div>

          <p className="text-xs sm:text-sm text-[#94a3b8] leading-relaxed">
            {t(`classes.occupancyStatusDesc.${meta.label}`, {
              defaultValue: meta.description,
            })}
          </p>

          {occupancy.peakHoursNote && (
            <p className="text-xs text-[#94a3b8] inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
              <span>
                {occupancy.peakHoursNote ===
                'Hafta içi 18:00–21:00 saatleri arası yoğunluk artışı beklenir.'
                  ? t('classes.defaultPeakHoursNote')
                  : occupancy.peakHoursNote}
              </span>
            </p>
          )}
        </div>

        <div className="w-full lg:w-[340px] bg-[#121416] border border-white/[0.06] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#00ff66]" />
              {t('classes.occupancyHourlyTitle')}
            </span>
            <span className="text-[11px] text-[#94a3b8]">TRT</span>
          </div>

          <div className="grid grid-cols-8 gap-2 items-end h-20 pt-2">
            {TYPICAL_HOURLY_PATTERN.map((bar) => {
              const barColor =
                bar.pct >= 80 ? '#f59e0b' : bar.pct >= 50 ? '#38bdf8' : '#00ff66';
              return (
                <div key={bar.hour} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div className="w-full bg-white/[0.04] rounded-t flex-1 flex items-end overflow-hidden">
                    <div
                      className="w-full rounded-t transition-all"
                      style={{ height: `${bar.pct}%`, backgroundColor: barColor }}
                      title={`${bar.hour} — %${bar.pct}`}
                    />
                  </div>
                  <span className="text-[10px] text-[#94a3b8] tabular-nums">
                    {bar.hour.slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
