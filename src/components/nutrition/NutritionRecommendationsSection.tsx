import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Droplets,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  AiNutritionAdvice,
  AiNutritionMealSuggestion,
  DietaryPreference,
  GoalId,
} from '../../types/fitness';
import type { AddMealLogInput } from '../../hooks/useNutritionData';
import { fetchAiNutritionAdvice } from '../../services/nutritionAiService';
import {
  DIETARY_PREFERENCES,
  getGoalNutritionTemplate,
  type MacroTargetsValues,
} from '../../utils/nutritionHelpers';

interface NutritionRecommendationsSectionProps {
  user: User;
  selectedDate: string;
  targets: MacroTargetsValues;
  weightKg: number;
  heightCm: number;
  onAddMeal: (input: AddMealLogInput) => Promise<boolean>;
  onShowToast: (msg: string) => void;
}

const GOAL_TAB_IDS: GoalId[] = [
  'baslangic',
  'kilo-verme',
  'kas-gelistirme',
  'form-koruma',
];

export default function NutritionRecommendationsSection({
  user,
  selectedDate,
  targets,
  weightKg,
  heightCm,
  onAddMeal,
  onShowToast,
}: NutritionRecommendationsSectionProps) {
  const { t, i18n } = useTranslation();
  const [selectedGoalTab, setSelectedGoalTab] = useState<GoalId>(targets.goal);
  const [dietaryPreference, setDietaryPreference] =
    useState<DietaryPreference>('Dengeli');
  const [allergyOrNote, setAllergyOrNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiAdvice, setAiAdvice] = useState<AiNutritionAdvice | null>(null);
  const [addedKey, setAddedKey] = useState<string | null>(null);

  const template = getGoalNutritionTemplate(selectedGoalTab, i18n.language);

  const handleQuickLogSuggestion = async (
    meal: AiNutritionMealSuggestion,
    keyId: string
  ) => {
    const ok = await onAddMeal({
      mealType: meal.mealType,
      foodName: meal.title,
      portionLabel: meal.portionLabel,
      calories: meal.calories,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatG: meal.fatG,
      loggedDate: selectedDate,
      notes: t('nutrition.templateAddedNote'),
    });
    if (ok) {
      setAddedKey(keyId);
      onShowToast(t('nutrition.templateAddedToast', { title: meal.title }));
      setTimeout(() => {
        setAddedKey((prev) => (prev === keyId ? null : prev));
      }, 2200);
    }
  };

  const handleGenerateAiAdvice = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError('');
    setAiLoading(true);
    try {
      const result = await fetchAiNutritionAdvice({
        user,
        goal: selectedGoalTab,
        weightKg,
        heightCm,
        dailyCalorieTarget: targets.dailyCalorieTarget,
        proteinTargetG: targets.proteinTargetG,
        carbsTargetG: targets.carbsTargetG,
        fatTargetG: targets.fatTargetG,
        dietaryPreference,
        allergyOrNote,
      });
      setAiAdvice(result.advice);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : t('nutrition.aiErrorFallback')
      );
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Zorunlu Sağlık & Diyetisyen Uyarısı */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-100/90 leading-relaxed">
          <p className="font-semibold text-amber-200 mb-0.5">
            {t('nutrition.disclaimerHeading')}
          </p>
          <p>{t('nutrition.disclaimer')}</p>
        </div>
      </div>

      {/* Yapay Zekâ Kişiselleştirilmiş Beslenme Önerisi */}
      <div className="bg-[#16191c] border border-white/10 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#e2e8f0] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#00ff66]" />
              <span>{t('nutrition.aiAssistantTitle')}</span>
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('nutrition.aiAssistantSubtitle', {
                calories: targets.dailyCalorieTarget,
              })}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleGenerateAiAdvice}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label className="block text-xs text-[#94a3b8] mb-1">
              {t('nutrition.dietaryPreferenceLabel')}
            </label>
            <select
              value={dietaryPreference}
              onChange={(e) =>
                setDietaryPreference(e.target.value as DietaryPreference)
              }
              className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            >
              {DIETARY_PREFERENCES.map((pref) => (
                <option key={pref} value={pref}>
                  {t(`nutrition.dietaryPreferences.${pref}`, pref)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <label className="block text-xs text-[#94a3b8] mb-1">
              {t('nutrition.avoidFoodLabel')}
            </label>
            <input
              type="text"
              maxLength={240}
              placeholder={t('nutrition.avoidFoodPlaceholder')}
              value={allergyOrNote}
              onChange={(e) => setAllergyOrNote(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs text-[#e2e8f0] placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={aiLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {aiLoading
                  ? t('nutrition.generatingMenu')
                  : t('nutrition.generateMenuBtn')}
              </span>
            </button>
          </div>
        </form>

        {aiError && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {aiError}
          </div>
        )}

        {aiAdvice && (
          <div className="pt-4 border-t border-white/[0.08] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.06] space-y-1">
                <p className="font-semibold text-[#00ff66]">
                  {t('nutrition.macroStrategyTitle')}
                </p>
                <p className="text-[#e2e8f0] leading-relaxed">
                  {aiAdvice.strategySummary}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.06] space-y-1">
                <p className="font-semibold text-cyan-300">
                  {t('nutrition.hydrationTipTitle')}
                </p>
                <p className="text-[#e2e8f0] leading-relaxed">
                  {aiAdvice.hydrationTip}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.06] space-y-1">
                <p className="font-semibold text-amber-300">
                  {t('nutrition.prePostTipTitle')}
                </p>
                <p className="text-[#e2e8f0] leading-relaxed">
                  {aiAdvice.prePostWorkoutTip}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {aiAdvice.sampleMeals.map((meal, index) => {
                const keyId = `ai_${index}_${meal.mealType}`;
                const isAdded = addedKey === keyId;
                return (
                  <div
                    key={keyId}
                    className="p-4 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#94a3b8]">
                        <span className="font-semibold text-[#00ff66]">
                          {t(`nutrition.mealTypes.${meal.mealType}`, meal.mealType)}
                        </span>
                        <span className="tabular-nums">
                          {t('nutrition.macroShortLine', {
                            calories: meal.calories,
                            protein: meal.proteinG,
                            carbs: meal.carbsG,
                            fat: meal.fatG,
                          })}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#e2e8f0]">
                        {meal.title}
                      </p>
                      <p className="text-xs text-[#94a3b8]">
                        {meal.portionLabel} · {meal.description}
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleQuickLogSuggestion(meal, keyId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer"
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#00ff66]" />
                            <span className="text-[#00ff66]">
                              {t('nutrition.addedWord')}
                            </span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>{t('nutrition.addToMealsBtn')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-[#94a3b8] italic">
              {t('nutrition.notePrefix', { text: aiAdvice.disclaimer })}
            </p>
          </div>
        )}
      </div>

      {/* Hedefe Göre Hazır Örnek Beslenme Önerileri */}
      <div className="bg-[#16191c] border border-white/10 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#e2e8f0]">
              {t('nutrition.goalTemplatesTitle')}
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('nutrition.goalTemplatesSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#121416] border border-white/10">
            {GOAL_TAB_IDS.map((goalId) => (
              <button
                key={goalId}
                type="button"
                onClick={() => setSelectedGoalTab(goalId)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedGoalTab === goalId
                    ? 'bg-[#00ff66] text-[#121416] font-semibold'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {t(`nutrition.goalTabs.${goalId}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-lg bg-[#121416] border border-white/[0.06] space-y-2">
          <h3 className="text-sm font-semibold text-[#e2e8f0]">
            {template.title}
          </h3>
          <p className="text-xs text-[#94a3b8]">{template.subtitle}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#e2e8f0]">
            <span>{template.macroFocus}</span>
            <span className="inline-flex items-center gap-1.5 text-cyan-300">
              <Droplets className="w-3.5 h-3.5" />
              <span>{template.hydrationRule}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {template.sampleMeals.map((meal, index) => {
            const keyId = `tpl_${selectedGoalTab}_${index}`;
            const isAdded = addedKey === keyId;
            return (
              <div
                key={keyId}
                className="p-4 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#94a3b8]">
                    <span className="font-semibold text-[#00ff66]">
                      {t(`nutrition.mealTypes.${meal.mealType}`, meal.mealType)}
                    </span>
                    <span className="tabular-nums">
                      {t('nutrition.macroShortLine', {
                        calories: meal.calories,
                        protein: meal.proteinG,
                        carbs: meal.carbsG,
                        fat: meal.fatG,
                      })}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#e2e8f0]">
                    {meal.title}
                  </p>
                  <p className="text-xs text-[#94a3b8]">
                    {meal.portionLabel} · {meal.description}
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleQuickLogSuggestion(meal, keyId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer"
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#00ff66]" />
                        <span className="text-[#00ff66]">
                          {t('nutrition.addedWord')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('nutrition.addToTodayBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
