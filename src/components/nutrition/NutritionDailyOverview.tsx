import React, { useEffect, useState } from 'react';
import { Flame, Pencil, Save, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GoalId } from '../../types/fitness';
import type { SaveNutritionTargetsInput } from '../../hooks/useNutritionData';
import type {
  DailyNutritionTotals,
  MacroTargetsValues,
  WeeklyNutritionDay,
} from '../../utils/nutritionHelpers';
import DailyWaterWidget from './DailyWaterWidget';

interface NutritionDailyOverviewProps {
  targets: MacroTargetsValues;
  recommendedTargets: MacroTargetsValues;
  hasCustomTarget: boolean;
  dailyTotals: DailyNutritionTotals;
  dailyWaterMl: number;
  weeklyDays?: WeeklyNutritionDay[];
  selectedDate?: string;
  saving: boolean;
  waterBusy: boolean;
  onSaveTargets: (input: SaveNutritionTargetsInput) => Promise<boolean>;
  onAdjustWater: (deltaMl: number) => Promise<boolean>;
  onSetWaterAmount: (amountMl: number) => Promise<boolean>;
}

const GOAL_LABELS_TR: Record<GoalId, string> = {
  baslangic: 'Spora Başlangıç',
  'kilo-verme': 'Yağ Yakımı',
  'kas-gelistirme': 'Kas Gelişimi',
  'form-koruma': 'Form Koruma',
};

const GOAL_LABELS_EN: Record<GoalId, string> = {
  baslangic: 'Beginner',
  'kilo-verme': 'Fat Loss',
  'kas-gelistirme': 'Muscle Growth',
  'form-koruma': 'Stay Fit',
};

export default function NutritionDailyOverview({
  targets,
  recommendedTargets,
  hasCustomTarget,
  dailyTotals,
  dailyWaterMl,
  weeklyDays = [],
  selectedDate,
  saving,
  waterBusy,
  onSaveTargets,
  onAdjustWater,
  onSetWaterAmount,
}: NutritionDailyOverviewProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');
  const locale = isEn ? 'en-US' : 'tr-TR';
  const goalLabels = isEn ? GOAL_LABELS_EN : GOAL_LABELS_TR;

  const [isEditingTargets, setIsEditingTargets] = useState(false);
  const [goal, setGoal] = useState<GoalId>(targets.goal);
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState(
    String(targets.dailyCalorieTarget)
  );
  const [proteinTargetG, setProteinTargetG] = useState(
    String(targets.proteinTargetG)
  );
  const [carbsTargetG, setCarbsTargetG] = useState(
    String(targets.carbsTargetG)
  );
  const [fatTargetG, setFatTargetG] = useState(String(targets.fatTargetG));
  const [waterTargetMl, setWaterTargetMl] = useState(
    String(targets.waterTargetMl)
  );

  useEffect(() => {
    if (!isEditingTargets) {
      setGoal(targets.goal);
      setDailyCalorieTarget(String(targets.dailyCalorieTarget));
      setProteinTargetG(String(targets.proteinTargetG));
      setCarbsTargetG(String(targets.carbsTargetG));
      setFatTargetG(String(targets.fatTargetG));
      setWaterTargetMl(String(targets.waterTargetMl));
    }
  }, [targets, isEditingTargets]);

  const caloriePct = Math.min(
    100,
    Math.round((dailyTotals.calories / Math.max(1, targets.dailyCalorieTarget)) * 100)
  );
  const calorieDiff = targets.dailyCalorieTarget - dailyTotals.calories;
  const isOverCalories = calorieDiff < 0;

  const handleSubmitTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSaveTargets({
      goal,
      dailyCalorieTarget: Number(dailyCalorieTarget) || 2000,
      proteinTargetG: Number(proteinTargetG) || 120,
      carbsTargetG: Number(carbsTargetG) || 200,
      fatTargetG: Number(fatTargetG) || 65,
      waterTargetMl: Number(waterTargetMl) || 2500,
    });
    if (ok) {
      setIsEditingTargets(false);
    }
  };

  const applyProfileRecommended = () => {
    setGoal(recommendedTargets.goal);
    setDailyCalorieTarget(String(recommendedTargets.dailyCalorieTarget));
    setProteinTargetG(String(recommendedTargets.proteinTargetG));
    setCarbsTargetG(String(recommendedTargets.carbsTargetG));
    setFatTargetG(String(recommendedTargets.fatTargetG));
    setWaterTargetMl(String(recommendedTargets.waterTargetMl));
  };

  const macroRows = [
    {
      key: 'protein',
      label: t('nutrition.protein'),
      current: dailyTotals.proteinG,
      target: targets.proteinTargetG,
      barColor: 'bg-[#00ff66]',
      textColor: 'text-[#00ff66]',
    },
    {
      key: 'carbs',
      label: t('nutrition.carbs'),
      current: dailyTotals.carbsG,
      target: targets.carbsTargetG,
      barColor: 'bg-cyan-400',
      textColor: 'text-cyan-300',
    },
    {
      key: 'fat',
      label: t('nutrition.fat'),
      current: dailyTotals.fatG,
      target: targets.fatTargetG,
      barColor: 'bg-amber-400',
      textColor: 'text-amber-300',
    },
  ];

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-[#16191c] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
                <Flame className="w-4 h-4 text-[#00ff66]" />
                <span>{t('nutrition.balanceTitle')}</span>
                <span aria-hidden="true">·</span>
                <span>{goalLabels[targets.goal]}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {hasCustomTarget
                    ? t('nutrition.customTargetBadge')
                    : t('nutrition.profileTargetBadge')}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2.5 tabular-nums">
                <span className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0]">
                  {dailyTotals.calories.toLocaleString(locale)}
                </span>
                <span className="text-sm text-[#94a3b8]">
                  / {targets.dailyCalorieTarget.toLocaleString(locale)} kcal
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditingTargets((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/[0.05] border border-white/10 text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isEditingTargets ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>{t('common.close')}</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{t('nutrition.editTargetsBtn')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
              <span className="text-[#94a3b8]">
                {t('nutrition.mealsCompletedText', {
                  count: dailyTotals.mealCount,
                  pct: caloriePct,
                })}
              </span>
              <span
                className={
                  isOverCalories
                    ? 'text-amber-300 font-semibold'
                    : 'text-[#00ff66] font-semibold'
                }
              >
                {isOverCalories
                  ? t('nutrition.kcalOver', {
                      kcal: Math.abs(calorieDiff).toLocaleString(locale),
                    })
                  : t('nutrition.kcalRemaining', {
                      kcal: calorieDiff.toLocaleString(locale),
                    })}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOverCalories ? 'bg-amber-400' : 'bg-[#00ff66]'
                }`}
                style={{ width: `${caloriePct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/[0.06]">
            {macroRows.map((macro) => {
              const pct = Math.min(
                100,
                Math.round((macro.current / Math.max(1, macro.target)) * 100)
              );
              return (
                <div key={macro.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#94a3b8] font-medium">
                      {macro.label}
                    </span>
                    <span className={`font-semibold ${macro.textColor}`}>
                      {macro.current} / {macro.target} g
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${macro.barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#94a3b8] tabular-nums">
                    {t('nutrition.pctOfTarget', { pct })}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <DailyWaterWidget
          dailyWaterMl={dailyWaterMl}
          waterTargetMl={targets.waterTargetMl}
          waterBusy={waterBusy}
          onAdjustWater={onAdjustWater}
          onSetWaterAmount={onSetWaterAmount}
          weeklyDays={weeklyDays}
          selectedDate={selectedDate}
        />
      </div>

      {isEditingTargets && (
        <form
          onSubmit={handleSubmitTargets}
          className="bg-[#16191c] border border-[#00ff66]/30 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#e2e8f0]">
                {t('nutrition.editTargetsHeading')}
              </h3>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                {t('nutrition.editTargetsSubheading')}
              </p>
            </div>
            <button
              type="button"
              onClick={applyProfileRecommended}
              className="px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-medium text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer"
            >
              {t('nutrition.autoCalcProfile')}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.goalLabel')}
              </label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as GoalId)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              >
                <option value="baslangic">{goalLabels.baslangic}</option>
                <option value="kilo-verme">{goalLabels['kilo-verme']}</option>
                <option value="kas-gelistirme">{goalLabels['kas-gelistirme']}</option>
                <option value="form-koruma">{goalLabels['form-koruma']}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.caloriesLabel')}
              </label>
              <input
                type="number"
                min={800}
                max={8000}
                required
                value={dailyCalorieTarget}
                onChange={(e) => setDailyCalorieTarget(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.proteinLabel')}
              </label>
              <input
                type="number"
                min={20}
                max={500}
                required
                value={proteinTargetG}
                onChange={(e) => setProteinTargetG(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.carbsLabel')}
              </label>
              <input
                type="number"
                min={20}
                max={1000}
                required
                value={carbsTargetG}
                onChange={(e) => setCarbsTargetG(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.fatLabel')}
              </label>
              <input
                type="number"
                min={10}
                max={400}
                required
                value={fatTargetG}
                onChange={(e) => setFatTargetG(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.waterTargetLabel')}
              </label>
              <input
                type="number"
                min={500}
                max={8000}
                step={250}
                required
                value={waterTargetMl}
                onChange={(e) => setWaterTargetMl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditingTargets(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[#94a3b8] hover:text-[#e2e8f0] transition-colors cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? t('common.saving') : t('nutrition.saveTargetsBtn')}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
