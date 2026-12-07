import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  LogIn,
  Salad,
} from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import type { GoalId } from './types/fitness';
import { useNutritionData } from './hooks/useNutritionData';
import {
  addDaysToDateStr,
  formatTurkishDate,
  getTurkeyDateStr,
} from './utils/membershipHelpers';
import { getGoalNutritionTemplate } from './utils/nutritionHelpers';
import NutritionDailyOverview from './components/nutrition/NutritionDailyOverview';
import MealLoggerSection from './components/nutrition/MealLoggerSection';
import WeeklyNutritionSummarySection from './components/nutrition/WeeklyNutritionSummarySection';
import NutritionRecommendationsSection from './components/nutrition/NutritionRecommendationsSection';

type NutritionTab = 'daily' | 'weekly' | 'recommendations';

export default function NutritionPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith('en') ? 'en-US' : 'tr-TR';
  const navigate = useNavigate();
  const {
    currentUser,
    selectedGoal: profileGoal,
    profileWeightKg,
    profileHeightCm,
    profileWeeklyDays,
    showToast,
  } = useAuth();
  const todayStr = useMemo(() => getTurkeyDateStr(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [activeTab, setActiveTab] = useState<NutritionTab>('daily');
  const [guestGoalTab, setGuestGoalTab] = useState<GoalId>(profileGoal);

  const {
    loading,
    hasCustomTarget,
    effectiveTargets,
    defaultRecommended,
    dailyMeals,
    dailyTotals,
    dailyWaterMl,
    weeklySummary,
    saving,
    busyId,
    error,
    saveTargets,
    addMeal,
    deleteMeal,
    adjustWater,
    setWaterAmount,
  } = useNutritionData(
    currentUser,
    profileGoal,
    profileWeightKg,
    profileHeightCm,
    profileWeeklyDays,
    selectedDate
  );

  if (!currentUser) {
    const guestTemplate = getGoalNutritionTemplate(guestGoalTab, i18n.language);
    return (
      <section className="py-14 lg:py-20 flex-1">
        <div className="max-w-[1060px] mx-auto px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div>
              <p className="text-xs font-medium text-[#00ff66] mb-1.5">
                {t('nutrition.guestEyebrow')}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
                {t('nutrition.title')}
              </h1>
              <p className="text-sm text-[#94a3b8] mt-1 max-w-2xl">
                {t('nutrition.guestSubtitle')}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/giris')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('nutrition.startTrackingLogin')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-4 py-2.5 rounded-lg bg-[#1a1d20] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('common.backHome')}
              </button>
            </div>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-100/90 leading-relaxed">
              <strong className="text-amber-200">{t('nutrition.importantNote')}</strong>{' '}
              {t('nutrition.disclaimer')}
            </p>
          </div>

          <div className="bg-[#16191c] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#e2e8f0]">
                {t('nutrition.sampleTitle')}
              </h2>
              <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#121416] border border-white/10">
                {(
                  [
                    'baslangic',
                    'kilo-verme',
                    'kas-gelistirme',
                    'form-koruma',
                  ] as const
                ).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGuestGoalTab(id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      guestGoalTab === id
                        ? 'bg-[#00ff66] text-[#121416] font-semibold'
                        : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                    }`}
                  >
                    {t(`nutrition.goalTabs.${id}`)}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-[#94a3b8]">
              {guestTemplate.subtitle} · {guestTemplate.macroFocus}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {guestTemplate.sampleMeals.map((meal, idx) => (
                <div
                  key={`${guestGoalTab}_${idx}`}
                  className="p-4 rounded-lg bg-[#121416] border border-white/[0.08] space-y-1"
                >
                  <div className="flex items-center justify-between text-xs text-[#94a3b8]">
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
                  <p className="text-xs text-[#94a3b8]">{meal.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 lg:py-16 flex-1">
      <div className="max-w-[1160px] mx-auto px-6 space-y-6">
        {/* Üst Başlık ve Tarih Seçici */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5 flex items-center gap-1.5">
              <Salad className="w-3.5 h-3.5" />
              <span>{t('nutrition.eyebrow')}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('nutrition.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('nutrition.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#16191c] border border-white/10">
              <button
                type="button"
                aria-label={t('nutrition.prevDayAria')}
                onClick={() =>
                  setSelectedDate((prev) => addDaysToDateStr(prev, -1))
                }
                className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <label className="inline-flex items-center gap-1.5 px-2 text-xs font-medium text-[#e2e8f0] cursor-pointer">
                <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
                <input
                  type="date"
                  max={todayStr}
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  className="bg-transparent text-xs text-[#e2e8f0] focus:outline-none tabular-nums cursor-pointer"
                />
              </label>
              <button
                type="button"
                aria-label={t('nutrition.nextDayAria')}
                disabled={selectedDate >= todayStr}
                onClick={() =>
                  setSelectedDate((prev) =>
                    prev < todayStr ? addDaysToDateStr(prev, 1) : prev
                  )
                }
                className="p-1.5 rounded-md text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.05] disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {selectedDate !== todayStr && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayStr)}
                  className="px-2 py-1 rounded-md text-[11px] font-semibold bg-[#00ff66]/15 text-[#00ff66] hover:bg-[#00ff66]/25 transition-colors cursor-pointer"
                >
                  {t('nutrition.todayBtn')}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('/antrenmanlarim')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#16191c] border border-white/10 text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('nutrition.myWorkoutsBtn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#16191c] border border-white/10 text-[#94a3b8] hover:text-[#e2e8f0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('common.home')}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* Günlük Kalori, Makro & Su Özeti (Her sekmede görünür) */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 h-52 rounded-xl bg-[#16191c] border border-white/10 animate-pulse" />
            <div className="lg:col-span-4 h-52 rounded-xl bg-[#16191c] border border-white/10 animate-pulse" />
          </div>
        ) : (
          <NutritionDailyOverview
            targets={effectiveTargets}
            recommendedTargets={defaultRecommended}
            hasCustomTarget={hasCustomTarget}
            dailyTotals={dailyTotals}
            dailyWaterMl={dailyWaterMl}
            weeklyDays={weeklySummary.days}
            selectedDate={selectedDate}
            saving={saving}
            waterBusy={busyId === `water_${selectedDate}`}
            onSaveTargets={async (input) => {
              const ok = await saveTargets(input);
              if (ok) {
                showToast(t('nutrition.targetsSavedToast'));
              }
              return ok;
            }}
            onAdjustWater={adjustWater}
            onSetWaterAmount={setWaterAmount}
          />
        )}

        {/* Sekme Çubuğu */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#16191c] border border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'daily'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('nutrition.tabDaily', { count: dailyMeals.length })}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('weekly')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'weekly'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('nutrition.tabWeekly')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('recommendations')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'recommendations'
                  ? 'bg-[#00ff66] text-[#121416]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {t('nutrition.tabRecommendations')}
            </button>
          </div>

          <p className="text-xs text-[#94a3b8]">
            {t('nutrition.selectedDateLabel')}{' '}
            <span className="text-[#e2e8f0] font-medium">
              {formatTurkishDate(selectedDate, locale)}
            </span>
          </p>
        </div>

        {/* Sekme İçeriği */}
        {activeTab === 'daily' && (
          <MealLoggerSection
            selectedDate={selectedDate}
            dailyMeals={dailyMeals}
            saving={saving}
            busyId={busyId}
            onAddMeal={async (input) => {
              const ok = await addMeal(input);
              if (ok) {
                showToast(t('nutrition.mealAddedToast'));
              }
              return ok;
            }}
            onDeleteMeal={deleteMeal}
          />
        )}

        {activeTab === 'weekly' && (
          <WeeklyNutritionSummarySection
            summary={weeklySummary}
            targets={effectiveTargets}
            selectedDate={selectedDate}
            onSelectDate={(dateStr) => {
              setSelectedDate(dateStr);
              setActiveTab('daily');
            }}
          />
        )}

        {activeTab === 'recommendations' && (
          <NutritionRecommendationsSection
            user={currentUser}
            selectedDate={selectedDate}
            targets={effectiveTargets}
            weightKg={profileWeightKg}
            heightCm={profileHeightCm}
            onAddMeal={addMeal}
            onShowToast={showToast}
          />
        )}

        {/* Sayfa Altı Sabit Sağlık Notu */}
        <div className="pt-2 border-t border-white/[0.06] text-[11px] text-[#94a3b8] flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400/80 shrink-0 mt-0.5" />
          <p>{t('nutrition.disclaimer')}</p>
        </div>
      </div>
    </section>
  );
}
