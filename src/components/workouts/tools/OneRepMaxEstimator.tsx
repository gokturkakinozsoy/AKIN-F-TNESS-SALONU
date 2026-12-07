import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Calculator, Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { calculateOneRepMax } from '../../../utils/gymTools';

interface OneRepMaxEstimatorProps {
  initialWeightKg?: number;
  onSendWeightToPlateCalc?: (weightKg: number) => void;
  onApplyWeightToSet?: (weightKg: number) => void;
}

export default function OneRepMaxEstimator({
  initialWeightKg = 60,
  onSendWeightToPlateCalc,
  onApplyWeightToSet,
}: OneRepMaxEstimatorProps) {
  const { t } = useTranslation();
  const [weightKg, setWeightKg] = useState<number>(
    initialWeightKg > 0 ? initialWeightKg : 60
  );
  const [reps, setReps] = useState<number>(8);

  const result = useMemo(
    () => calculateOneRepMax(weightKg, reps),
    [weightKg, reps]
  );

  return (
    <div className="space-y-4" data-testid="one-rep-max-estimator">
      <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#e2e8f0] inline-flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-[#38bdf8]" />
              <span>{t('workouts.tools.oneRm.title')}</span>
            </h3>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('workouts.tools.oneRm.subtitle')}
            </p>
          </div>
          {onSendWeightToPlateCalc && result.estimated1RM > 0 && (
            <button
              type="button"
              onClick={() => onSendWeightToPlateCalc(result.estimated1RM)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-[#38bdf8]/40 text-[#38bdf8] text-xs font-semibold hover:bg-[#38bdf8]/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>
                {t('workouts.tools.oneRm.load1RmToPlate', {
                  kg: result.estimated1RM,
                })}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Ağırlık & Tekrar Girişleri */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="one-rm-weight"
              className="block text-[11px] font-medium text-[#94a3b8] mb-1.5"
            >
              {t('workouts.tools.oneRm.weightInputLabel')}
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setWeightKg((w) => Math.max(0, Math.round((w - 2.5) * 2) / 2))
                }
                aria-label={t('workouts.tools.oneRm.decreaseWeightAria')}
                className="min-h-[44px] min-w-[44px] rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] hover:border-[#38bdf8]/50 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                id="one-rm-weight"
                type="number"
                min={0}
                max={600}
                step={2.5}
                value={weightKg}
                onChange={(e) =>
                  setWeightKg(Math.max(0, Number(e.target.value) || 0))
                }
                className="min-h-[44px] w-full text-center px-2 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-base font-bold text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8] tabular-nums"
              />
              <button
                type="button"
                onClick={() =>
                  setWeightKg((w) =>
                    Math.min(600, Math.round((w + 2.5) * 2) / 2)
                  )
                }
                aria-label={t('workouts.tools.oneRm.increaseWeightAria')}
                className="min-h-[44px] min-w-[44px] rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] hover:border-[#38bdf8]/50 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="one-rm-reps"
              className="block text-[11px] font-medium text-[#94a3b8] mb-1.5"
            >
              {t('workouts.tools.oneRm.repsInputLabel')}
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReps((r) => Math.max(1, r - 1))}
                aria-label={t('workouts.tools.oneRm.decreaseRepsAria')}
                className="min-h-[44px] min-w-[44px] rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] hover:border-[#38bdf8]/50 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                id="one-rm-reps"
                type="number"
                min={1}
                max={30}
                step={1}
                value={reps}
                onChange={(e) =>
                  setReps(
                    Math.max(1, Math.min(30, Math.round(Number(e.target.value) || 1)))
                  )
                }
                className="min-h-[44px] w-full text-center px-2 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-base font-bold text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8] tabular-nums"
              />
              <button
                type="button"
                onClick={() => setReps((r) => Math.min(30, r + 1))}
                aria-label={t('workouts.tools.oneRm.increaseRepsAria')}
                className="min-h-[44px] min-w-[44px] rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] hover:border-[#38bdf8]/50 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Tahmini 1RM Özeti ve Formül Karşılaştırması */}
        <div className="rounded-xl bg-[#181b1e] border border-[#00ff66]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold text-[#00ff66] block">
              {t('workouts.tools.oneRm.estimatedHeading')}
            </span>
            <p
              data-testid="estimated-1rm-value"
              className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tabular-nums mt-0.5"
            >
              {result.estimated1RM} kg
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#94a3b8] tabular-nums">
            <span>
              Epley:{' '}
              <strong className="text-[#e2e8f0]">{result.epleyKg} kg</strong>
            </span>
            <span>
              Brzycki:{' '}
              <strong className="text-[#e2e8f0]">{result.brzyckiKg} kg</strong>
            </span>
            <span>
              Lombardi:{' '}
              <strong className="text-[#e2e8f0]">{result.lombardiKg} kg</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Antrenman Yüzde Tablosu */}
      <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#e2e8f0]">
            {t('workouts.tools.oneRm.zonesTitle')}
          </span>
          <span className="text-[11px] text-[#94a3b8]">
            {t('workouts.tools.oneRm.zonesHint')}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {result.zones.map((zone) => (
            <button
              key={zone.pct}
              type="button"
              onClick={() => {
                if (onApplyWeightToSet) {
                  onApplyWeightToSet(zone.weightKg);
                } else if (onSendWeightToPlateCalc) {
                  onSendWeightToPlateCalc(zone.weightKg);
                }
              }}
              className="p-3 rounded-lg bg-[#181b1e] border border-white/[0.08] hover:border-[#00ff66]/50 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between text-[11px] text-[#94a3b8] tabular-nums">
                <span className="font-semibold text-[#38bdf8]">{zone.pct}%</span>
                <span>
                  {t('workouts.tools.oneRm.repsTag', { range: zone.repRange })}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-sm font-bold text-[#e2e8f0] tabular-nums">
                  {zone.weightKg} kg
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#94a3b8] group-hover:text-[#00ff66] transition-colors" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
