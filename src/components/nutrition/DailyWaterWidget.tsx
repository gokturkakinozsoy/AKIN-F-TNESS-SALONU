import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { WeeklyNutritionDay } from '../../utils/nutritionHelpers';

interface DailyWaterWidgetProps {
  dailyWaterMl: number;
  waterTargetMl: number;
  waterBusy: boolean;
  onAdjustWater: (deltaMl: number) => Promise<boolean>;
  onSetWaterAmount: (amountMl: number) => Promise<boolean>;
  weeklyDays?: WeeklyNutritionDay[];
  selectedDate?: string;
  variant?: 'full' | 'compact';
  onOpenNutritionPage?: () => void;
}

const QUICK_WATER_AMOUNTS = [
  { ml: 200, key: 'glass200' },
  { ml: 330, key: 'bottle330' },
  { ml: 500, key: 'flask500' },
  { ml: 750, key: 'shaker750' },
] as const;

export default function DailyWaterWidget({
  dailyWaterMl,
  waterTargetMl,
  waterBusy,
  onAdjustWater,
  onSetWaterAmount,
  weeklyDays = [],
  selectedDate,
  variant = 'full',
  onOpenNutritionPage,
}: DailyWaterWidgetProps) {
  const { t } = useTranslation();
  const [customMlInput, setCustomMlInput] = useState('');

  const safeTargetMl = Math.max(500, waterTargetMl || 2500);
  const rawPct = Math.round((dailyWaterMl / safeTargetMl) * 100);
  const waterPct = Math.min(100, Math.max(0, rawPct));
  const goalReached = dailyWaterMl >= safeTargetMl;
  const remainingMl = Math.max(0, safeTargetMl - dailyWaterMl);
  const glassesCount = Math.round(dailyWaterMl / 250);

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (waterPct / 100) * ringCircumference;

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.round(Number(customMlInput));
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 5000) return;
    const ok = await onAdjustWater(parsed);
    if (ok) {
      setCustomMlInput('');
    }
  };

  if (variant === 'compact') {
    return (
      <section
        data-testid="daily-water-widget-compact"
        className="mb-8 bg-[#16191c] border border-white/10 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 64 64"
              className="w-14 h-14 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="5"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke={goalReached ? '#00ff66' : '#22d3ee'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300"
              />
            </svg>
            <span className="absolute text-xs font-bold text-[#e2e8f0] tabular-nums">
              %{waterPct}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
              <Droplets className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="font-medium text-[#e2e8f0]">
                {t('nutrition.dailyWaterTitle')}
              </span>
              {goalReached && (
                <span className="inline-flex items-center gap-1 text-[#00ff66] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('nutrition.waterGoalDoneShort')}
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="font-display text-2xl font-bold text-[#e2e8f0]">
                {(dailyWaterMl / 1000).toFixed(2)} L
              </span>
              <span className="text-xs text-[#94a3b8]">
                / {(safeTargetMl / 1000).toFixed(2)} L ·{' '}
                {t('nutrition.glassesCount', { count: glassesCount })}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={waterBusy || dailyWaterMl === 0}
            onClick={() => void onAdjustWater(-250)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-white/25 disabled:opacity-40 transition-colors cursor-pointer tabular-nums"
          >
            <Minus className="w-3.5 h-3.5" />
            <span>250 ml</span>
          </button>
          <button
            type="button"
            disabled={waterBusy}
            onClick={() => void onAdjustWater(250)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40 transition-colors cursor-pointer tabular-nums"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>250 ml</span>
          </button>
          <button
            type="button"
            disabled={waterBusy}
            onClick={() => void onAdjustWater(500)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-[#00ff66]/15 border border-[#00ff66]/35 text-xs font-semibold text-[#00ff66] hover:bg-[#00ff66]/25 disabled:opacity-40 transition-colors cursor-pointer tabular-nums"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>500 ml</span>
          </button>
          {onOpenNutritionPage && (
            <button
              type="button"
              onClick={onOpenNutritionPage}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs font-medium text-[#94a3b8] hover:text-[#e2e8f0] hover:border-white/25 transition-colors cursor-pointer"
            >
              <span>{t('nutrition.openHydrationDetailsBtn')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <div
      data-testid="daily-water-widget"
      className="lg:col-span-4 bg-[#16191c] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-4"
    >
      {/* Üst Başlık ve İlerleme Halkası */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 64 64"
              className="w-16 h-16 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="5.5"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke={goalReached ? '#00ff66' : '#22d3ee'}
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300"
              />
            </svg>
            <span
              className={`absolute text-xs font-bold tabular-nums ${
                goalReached ? 'text-[#00ff66]' : 'text-cyan-300'
              }`}
            >
              %{waterPct}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[#94a3b8]">
              <Droplets className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>{t('nutrition.dailyWaterTitle')}</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5 tabular-nums flex-wrap">
              <span
                className="font-display text-2xl sm:text-3xl font-bold text-[#e2e8f0]"
                data-testid="water-liters-readout"
              >
                {(dailyWaterMl / 1000).toFixed(2)} L
              </span>
              <span className="text-xs text-[#94a3b8]">
                / {(safeTargetMl / 1000).toFixed(2)} L
              </span>
            </div>
            <p className="text-[11px] text-[#94a3b8] tabular-nums mt-0.5">
              {goalReached ? (
                <span className="text-[#00ff66] font-semibold">
                  {t('nutrition.waterGoalCompletedMsg')}
                </span>
              ) : (
                t('nutrition.waterRemainingMl', { ml: remainingMl })
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={waterBusy || dailyWaterMl === 0}
          onClick={() => void onSetWaterAmount(0)}
          title={t('nutrition.resetWaterTitle')}
          aria-label={t('nutrition.resetWaterTitle')}
          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.05] disabled:opacity-35 transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bardak Özeti & İlerleme Çubuğu */}
      <div>
        <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
          <span className="text-[#94a3b8]">
            {t('nutrition.glassesCount', { count: glassesCount })} · {dailyWaterMl} ml
          </span>
          <span
            className={
              goalReached
                ? 'text-[#00ff66] font-semibold'
                : 'text-cyan-300 font-semibold'
            }
          >
            {rawPct}%
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              goalReached ? 'bg-[#00ff66]' : 'bg-cyan-400'
            }`}
            style={{ width: `${waterPct}%` }}
          />
        </div>
      </div>

      {/* Hızlı Kap Ekleme Düğmeleri */}
      <div className="grid grid-cols-2 gap-2">
        {QUICK_WATER_AMOUNTS.map((preset, idx) => (
          <button
            key={preset.ml}
            type="button"
            disabled={waterBusy}
            onClick={() => void onAdjustWater(preset.ml)}
            className={`min-h-[42px] inline-flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 tabular-nums border ${
              idx >= 2
                ? 'bg-[#00ff66]/10 border-[#00ff66]/30 text-[#00ff66] hover:bg-[#00ff66]/20'
                : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>{preset.ml} ml</span>
            </span>
            <span className="text-[11px] opacity-80 font-normal">
              {t(`nutrition.waterPresets.${preset.key}`)}
            </span>
          </button>
        ))}
      </div>

      {/* Geri Al & Özel Miktar Ekleme */}
      <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
        <button
          type="button"
          disabled={waterBusy || dailyWaterMl === 0}
          onClick={() => void onAdjustWater(-250)}
          aria-label={t('nutrition.waterUndoAria')}
          className="min-h-[40px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#121416] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-white/25 disabled:opacity-40 transition-colors cursor-pointer tabular-nums shrink-0"
        >
          <Minus className="w-3.5 h-3.5" />
          <span>250 ml</span>
        </button>

        <input
          type="number"
          min={25}
          max={5000}
          step={25}
          value={customMlInput}
          onChange={(e) => setCustomMlInput(e.target.value)}
          placeholder={t('nutrition.waterCustomPlaceholder')}
          aria-label={t('nutrition.waterCustomAria')}
          className="flex-1 min-w-0 min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] placeholder:text-[#64748b] tabular-nums focus:outline-none focus:border-cyan-400"
        />

        <button
          type="submit"
          disabled={waterBusy || !customMlInput.trim()}
          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-cyan-400/50 hover:text-cyan-300 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
        >
          {t('common.add')}
        </button>
      </form>

      {/* Son 7 Gün Hidrasyon Mini Çubukları */}
      {weeklyDays.length > 0 && (
        <div className="pt-2.5 border-t border-white/[0.06]">
          <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mb-1.5">
            <span>{t('nutrition.waterWeeklyMiniTitle')}</span>
            <span className="tabular-nums">
              {t('nutrition.waterDaysMetTarget', {
                met: weeklyDays.filter((d) => d.waterMl >= safeTargetMl).length,
                total: weeklyDays.length,
              })}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 items-end h-10">
            {weeklyDays.map((day) => {
              const dayPct = Math.min(
                100,
                Math.round((day.waterMl / safeTargetMl) * 100)
              );
              const barH = day.waterMl > 0 ? Math.max(18, dayPct) : 10;
              const isSelected = day.dateStr === selectedDate;
              const isDayGoal = day.waterMl >= safeTargetMl;
              return (
                <div
                  key={day.dateStr}
                  title={`${day.shortDayLabel}: ${day.waterMl} ml`}
                  className="h-full flex flex-col justify-end items-center gap-0.5"
                >
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className={`w-full rounded-sm transition-all ${
                        day.waterMl === 0
                          ? 'bg-white/[0.07]'
                          : isDayGoal
                            ? 'bg-[#00ff66]'
                            : 'bg-cyan-400/80'
                      } ${isSelected ? 'ring-1 ring-white/80' : ''}`}
                      style={{ height: `${barH}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
