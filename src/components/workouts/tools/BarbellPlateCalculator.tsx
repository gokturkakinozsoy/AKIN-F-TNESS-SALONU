import React, { useMemo, useState } from 'react';
import { Check, Minus, Plus, Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  calculateBarbellPlates,
  STANDARD_PLATES_KG,
  type BarWeightOption,
} from '../../../utils/gymTools';

interface BarbellPlateCalculatorProps {
  targetWeightKg: number;
  onTargetWeightChange: (nextWeight: number) => void;
  onApplyToWorkingWeight?: (weightKg: number) => void;
}

const BAR_OPTIONS: Array<{ weight: BarWeightOption; labelKey: string }> = [
  { weight: 20, labelKey: 'workouts.tools.plateCalc.bar20' },
  { weight: 15, labelKey: 'workouts.tools.plateCalc.bar15' },
  { weight: 10, labelKey: 'workouts.tools.plateCalc.bar10' },
  { weight: 0, labelKey: 'workouts.tools.plateCalc.bar0' },
];

export default function BarbellPlateCalculator({
  targetWeightKg,
  onTargetWeightChange,
  onApplyToWorkingWeight,
}: BarbellPlateCalculatorProps) {
  const { t } = useTranslation();
  const [barWeightKg, setBarWeightKg] = useState<BarWeightOption>(20);
  const [enabledPlates, setEnabledPlates] = useState<number[]>(() =>
    STANDARD_PLATES_KG.map((p) => p.weightKg)
  );
  const [appliedPulse, setAppliedPulse] = useState(false);

  const calculation = useMemo(
    () =>
      calculateBarbellPlates(targetWeightKg, barWeightKg, enabledPlates),
    [barWeightKg, enabledPlates, targetWeightKg]
  );

  const togglePlateAvailability = (plateWeight: number) => {
    setEnabledPlates((prev) => {
      if (prev.includes(plateWeight)) {
        if (prev.length <= 1) return prev;
        return prev.filter((w) => w !== plateWeight);
      }
      return [...prev, plateWeight].sort((a, b) => b - a);
    });
  };

  const adjustWeight = (delta: number) => {
    const next = Math.max(barWeightKg, Math.min(500, targetWeightKg + delta));
    onTargetWeightChange(Math.round(next * 4) / 4);
  };

  // Visual SVG layout calculations
  const svgW = 520;
  const svgH = 148;
  const centerY = svgH / 2;
  const shaftLeft = 146;
  const shaftRight = svgW - 146;
  const collarW = 9;
  const maxPlateH = 98;

  return (
    <div className="space-y-4" data-testid="barbell-plate-calculator">
      {/* Başlık & Hedef Ağırlık Kontrolleri */}
      <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#e2e8f0] inline-flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#00ff66]" />
              <span>{t('workouts.tools.plateCalc.title')}</span>
            </h3>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('workouts.tools.plateCalc.subtitle')}
            </p>
          </div>
          {onApplyToWorkingWeight && (
            <button
              type="button"
              onClick={() => {
                onApplyToWorkingWeight(calculation.actualTotalKg);
                setAppliedPulse(true);
                setTimeout(() => setAppliedPulse(false), 1600);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {appliedPulse && <Check className="w-3.5 h-3.5" />}
              <span>
                {appliedPulse
                  ? t('workouts.tools.plateCalc.appliedToSet')
                  : t('workouts.tools.plateCalc.applyToSet', {
                      kg: calculation.actualTotalKg,
                    })}
              </span>
            </button>
          )}
        </div>

        {/* Hedef Ağırlık Girişi ve Dokunmatik Artır/Azalt */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="plate-calc-target-weight"
              className="block text-[11px] font-medium text-[#94a3b8] mb-1.5"
            >
              {t('workouts.tools.plateCalc.targetWeightLabel')}
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => adjustWeight(-5)}
                aria-label={t('workouts.tools.plateCalc.minus5Aria')}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/50 cursor-pointer tabular-nums"
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => adjustWeight(-2.5)}
                aria-label={t('workouts.tools.plateCalc.minus25Aria')}
                className="min-h-[44px] min-w-[44px] px-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#cbd5e1] hover:border-[#00ff66]/50 cursor-pointer inline-flex items-center justify-center"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="plate-calc-target-weight"
                type="number"
                min={0}
                max={500}
                step={2.5}
                value={targetWeightKg}
                onChange={(e) =>
                  onTargetWeightChange(Math.max(0, Number(e.target.value) || 0))
                }
                className="min-h-[44px] w-full text-center px-2 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-base font-bold text-[#00ff66] focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
              <button
                type="button"
                onClick={() => adjustWeight(2.5)}
                aria-label={t('workouts.tools.plateCalc.plus25Aria')}
                className="min-h-[44px] min-w-[44px] px-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#cbd5e1] hover:border-[#00ff66]/50 cursor-pointer inline-flex items-center justify-center"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => adjustWeight(5)}
                aria-label={t('workouts.tools.plateCalc.plus5Aria')}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/50 cursor-pointer tabular-nums"
              >
                +5
              </button>
            </div>
          </div>

          <div className="sm:col-span-7">
            <span className="block text-[11px] font-medium text-[#94a3b8] mb-1.5">
              {t('workouts.tools.plateCalc.barTypeLabel')}
            </span>
            <div
              role="group"
              aria-label={t('workouts.tools.plateCalc.barTypeLabel')}
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
            >
              {BAR_OPTIONS.map((opt) => {
                const active = barWeightKg === opt.weight;
                return (
                  <button
                    key={opt.weight}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setBarWeightKg(opt.weight);
                      if (targetWeightKg < opt.weight) {
                        onTargetWeightChange(opt.weight);
                      }
                    }}
                    className={`min-h-[44px] px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                        : 'bg-[#1a1d20] border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0]'
                    }`}
                  >
                    {t(opt.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Salondaki Mevcut Plakalar */}
        <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[#94a3b8]">
            {t('workouts.tools.plateCalc.availablePlatesLabel')}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {STANDARD_PLATES_KG.map((plate) => {
              const enabled = enabledPlates.includes(plate.weightKg);
              return (
                <button
                  key={plate.weightKg}
                  type="button"
                  aria-pressed={enabled}
                  onClick={() => togglePlateAvailability(plate.weightKg)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer tabular-nums inline-flex items-center gap-1.5 ${
                    enabled
                      ? 'bg-[#1a1d20] border-white/20 text-[#e2e8f0]'
                      : 'bg-transparent border-white/[0.06] text-[#94a3b8]/45 line-through'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{
                      backgroundColor: enabled ? plate.color : '#475569',
                    }}
                  />
                  <span>{plate.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Görsel Halter (SVG) & Tek Taraf Dizilim */}
      <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-xs text-[#94a3b8] tabular-nums">
            <span>{t('workouts.tools.plateCalc.loadedTotalLabel')}: </span>
            <strong className="text-base text-[#e2e8f0] font-bold">
              {calculation.actualTotalKg} kg
            </strong>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>
              {t('workouts.tools.plateCalc.perSideLabel', {
                kg: calculation.actualPerSideKg,
              })}
            </span>
          </div>

          {!calculation.isExactMatch && calculation.targetWeightKg > barWeightKg && (
            <span className="text-[11px] font-medium text-amber-400 tabular-nums">
              {t('workouts.tools.plateCalc.approxNotice', {
                diff:
                  calculation.remainderKg > 0
                    ? `+${calculation.remainderKg}`
                    : String(calculation.remainderKg),
              })}
            </span>
          )}
        </div>

        {/* Inline SVG Halter Şeması */}
        <div className="rounded-xl bg-[#181b1e] border border-white/[0.06] px-2 py-3 overflow-hidden">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto max-h-[175px]"
            role="img"
            aria-label={t('workouts.tools.plateCalc.svgAria', {
              total: calculation.actualTotalKg,
              perSide: calculation.actualPerSideKg,
            })}
          >
            {/* Ana Halter Çubuğu */}
            <rect
              x={22}
              y={centerY - 5}
              width={svgW - 44}
              height={10}
              rx={4}
              fill="#64748b"
            />
            {/* Sol ve Sağ Kovan Bilezikleri (Sleeve Collars) */}
            <rect
              x={shaftLeft - collarW}
              y={centerY - 14}
              width={collarW}
              height={28}
              rx={2}
              fill="#94a3b8"
            />
            <rect
              x={shaftRight}
              y={centerY - 14}
              width={collarW}
              height={28}
              rx={2}
              fill="#94a3b8"
            />

            {/* Orta Bar Ağırlığı Yazısı */}
            <text
              x={svgW / 2}
              y={centerY - 16}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="11"
              fontWeight="600"
            >
              {barWeightKg > 0 ? `BAR ${barWeightKg} kg` : 'PLATE LOADED'}
            </text>

            {/* Sağ ve Sol Taraf Plakalar (En ağırdan en hafife dışa doğru) */}
            {(() => {
              const items: React.ReactNode[] = [];
              let leftCursor = shaftLeft - collarW - 3;
              let rightCursor = shaftRight + collarW + 3;

              calculation.expandedPerSide.slice(0, 10).forEach((plate, idx) => {
                const ph = Math.round(maxPlateH * plate.heightRatio);
                const pw = plate.thicknessPx;
                const py = centerY - ph / 2;

                // Sol plaka (sağa dayalı ilerle -> sola doğru)
                const lx = leftCursor - pw;
                items.push(
                  <g key={`left-${idx}`}>
                    <rect
                      x={lx}
                      y={py}
                      width={pw}
                      height={ph}
                      rx={2.5}
                      fill={plate.color}
                      stroke="#0f1215"
                      strokeWidth={1}
                    />
                  </g>
                );
                leftCursor = lx - 2;

                // Sağ plaka
                const rx = rightCursor;
                items.push(
                  <g key={`right-${idx}`}>
                    <rect
                      x={rx}
                      y={py}
                      width={pw}
                      height={ph}
                      rx={2.5}
                      fill={plate.color}
                      stroke="#0f1215"
                      strokeWidth={1}
                    />
                    {pw >= 10 && (
                      <text
                        x={rx + pw / 2}
                        y={centerY + 3}
                        textAnchor="middle"
                        fill={plate.textColor}
                        fontSize="7.5"
                        fontWeight="700"
                      >
                        {plate.weightKg}
                      </text>
                    )}
                  </g>
                );
                rightCursor = rx + pw + 2;
              });

              return items;
            })()}
          </svg>
        </div>

        {/* Tek Taraf Plaka Listesi */}
        {calculation.platesPerSide.length === 0 ? (
          <p className="text-xs text-[#94a3b8] text-center py-1">
            {t('workouts.tools.plateCalc.emptyPlatesHint', { bar: barWeightKg })}
          </p>
        ) : (
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-[#94a3b8] block">
              {t('workouts.tools.plateCalc.perSideBreakdownTitle')}
            </span>
            <div className="flex flex-wrap gap-2">
              {calculation.platesPerSide.map((p) => (
                <div
                  key={p.weightKg}
                  className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.08] flex items-center gap-2 text-xs tabular-nums"
                >
                  <span
                    className="w-3 h-3 rounded-xs shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="font-bold text-[#e2e8f0]">
                    {p.count} × {p.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
