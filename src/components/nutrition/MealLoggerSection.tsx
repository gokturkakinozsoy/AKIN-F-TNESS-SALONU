import React, { useMemo, useState } from 'react';
import {
  Barcode,
  Coffee,
  Moon,
  Plus,
  Sun,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MealLogDoc, MealType } from '../../types/fitness';
import type { AddMealLogInput } from '../../hooks/useNutritionData';
import { formatTurkishDate } from '../../utils/membershipHelpers';
import {
  type FoodPreset,
  getCommonFoodPresets,
  MEAL_TYPES,
} from '../../utils/nutritionHelpers';
import { EmptyStateCard } from '../common/StateFeedback';
import BarcodeScannerModal from './BarcodeScannerModal';

interface MealLoggerSectionProps {
  selectedDate: string;
  dailyMeals: MealLogDoc[];
  saving: boolean;
  busyId: string | null;
  onAddMeal: (input: AddMealLogInput) => Promise<boolean>;
  onDeleteMeal: (mealId: string) => Promise<void>;
}

const MEAL_ICON_MAP: Record<MealType, React.ReactNode> = {
  Kahvaltı: <Coffee className="w-4 h-4 text-amber-300" />,
  Öğle: <Sun className="w-4 h-4 text-[#00ff66]" />,
  Akşam: <Moon className="w-4 h-4 text-cyan-300" />,
  'Ara Öğün': <Utensils className="w-4 h-4 text-emerald-300" />,
};

export default function MealLoggerSection({
  selectedDate,
  dailyMeals,
  saving,
  busyId,
  onAddMeal,
  onDeleteMeal,
}: MealLoggerSectionProps) {
  const { t, i18n } = useTranslation();
  const [mealType, setMealType] = useState<MealType>('Kahvaltı');
  const [foodName, setFoodName] = useState('');
  const [portionLabel, setPortionLabel] = useState('');
  const [calories, setCalories] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [notes, setNotes] = useState('');
  const [activeMealFilter, setActiveMealFilter] = useState<MealType | 'Tümü'>(
    'Tümü'
  );
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);

  const formattedSelectedDate = useMemo(() => {
    if (i18n.language.startsWith('en')) {
      const d = new Date(`${selectedDate}T00:00:00`);
      return Number.isNaN(d.getTime())
        ? selectedDate
        : d.toLocaleDateString('en-US', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
    }
    return formatTurkishDate(selectedDate);
  }, [i18n.language, selectedDate]);

  const foodPresets = useMemo(
    () => getCommonFoodPresets(i18n.language),
    [i18n.language]
  );

  const handleApplyPreset = (preset: FoodPreset) => {
    setMealType(preset.mealType);
    setFoodName(preset.foodName);
    setPortionLabel(preset.portionLabel);
    setCalories(String(preset.calories));
    setProteinG(String(preset.proteinG));
    setCarbsG(String(preset.carbsG));
    setFatG(String(preset.fatG));
  };

  const handlePrefillFromBarcode = (input: AddMealLogInput) => {
    setMealType(input.mealType);
    setFoodName(input.foodName);
    setPortionLabel(input.portionLabel || '');
    setCalories(String(input.calories));
    setProteinG(String(input.proteinG));
    setCarbsG(String(input.carbsG));
    setFatG(String(input.fatG));
    setNotes(input.notes || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodName.trim()) return;

    const ok = await onAddMeal({
      mealType,
      foodName,
      portionLabel,
      calories: Number(calories) || 0,
      proteinG: Number(proteinG) || 0,
      carbsG: Number(carbsG) || 0,
      fatG: Number(fatG) || 0,
      loggedDate: selectedDate,
      notes,
    });

    if (ok) {
      setFoodName('');
      setPortionLabel('');
      setCalories('');
      setProteinG('');
      setCarbsG('');
      setFatG('');
      setNotes('');
    }
  };

  const filteredMeals = useMemo(() => {
    if (activeMealFilter === 'Tümü') return dailyMeals;
    return dailyMeals.filter((m) => m.mealType === activeMealFilter);
  }, [dailyMeals, activeMealFilter]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Sol: Öğün Kaydı Formu & Hızlı Şablonlar */}
      <div className="lg:col-span-5 space-y-4">
        <form
          onSubmit={handleSubmit}
          className="bg-[#16191c] border border-white/10 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#e2e8f0]">
                {t('nutrition.addMealTitle')}
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                {t('nutrition.addMealSubtitle', { date: formattedSelectedDate })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBarcodeModalOpen(true)}
              data-testid="open-barcode-scanner-btn"
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00ff66]/12 border border-[#00ff66]/35 text-xs font-semibold text-[#00ff66] hover:bg-[#00ff66]/20 transition-colors cursor-pointer shrink-0"
            >
              <Barcode className="w-4 h-4" />
              <span>{t('nutrition.barcode.openScannerBtn')}</span>
            </button>
          </div>

          <div>
            <label className="block text-xs text-[#94a3b8] mb-1.5">
              {t('nutrition.mealTimeLabel')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#121416] border border-white/10">
              {MEAL_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMealType(type)}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    mealType === type
                      ? 'bg-[#00ff66] text-[#121416] font-semibold'
                      : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                  }`}
                >
                  {t(`nutrition.mealTypes.${type}`, type)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.foodNameLabel')}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                placeholder={t('nutrition.foodNamePlaceholder')}
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.portionLabel')}
              </label>
              <input
                type="text"
                maxLength={80}
                placeholder={t('nutrition.portionPlaceholder')}
                value={portionLabel}
                onChange={(e) => setPortionLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.caloriesLabel')}
              </label>
              <input
                type="number"
                required
                min={1}
                max={5000}
                placeholder="450"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] tabular-nums placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.proteinLabel')}
              </label>
              <input
                type="number"
                required
                min={0}
                max={500}
                placeholder="35"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] tabular-nums placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.carbsLabel')}
              </label>
              <input
                type="number"
                required
                min={0}
                max={800}
                placeholder="45"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] tabular-nums placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.fatLabel')}
              </label>
              <input
                type="number"
                required
                min={0}
                max={400}
                placeholder="14"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] tabular-nums placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-[#94a3b8] mb-1">
                {t('nutrition.noteOptionalLabel')}
              </label>
              <input
                type="text"
                maxLength={240}
                placeholder={t('nutrition.notePlaceholder')}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:outline-none focus:border-[#00ff66]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#00ff66] text-[#121416] text-sm font-semibold hover:bg-[#10b981] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? t('common.saving') : t('nutrition.saveMealBtn')}</span>
          </button>
        </form>

        {/* Hızlı Doldurma Seçenekleri */}
        <div className="bg-[#16191c] border border-white/10 rounded-xl p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0]">
              {t('nutrition.quickTemplatesTitle')}
            </h3>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('nutrition.quickTemplatesSubtitle')}
            </p>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {foodPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className="w-full py-2.5 text-left flex items-center justify-between gap-3 hover:bg-white/[0.03] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#e2e8f0] truncate">
                    {preset.foodName}
                  </p>
                  <p className="text-[11px] text-[#94a3b8] mt-0.5 tabular-nums">
                    {t(`nutrition.mealTypes.${preset.mealType}`, preset.mealType)} ·{' '}
                    {t('nutrition.macroShortLine', {
                      calories: preset.calories,
                      protein: preset.proteinG,
                      carbs: preset.carbsG,
                      fat: preset.fatG,
                    })}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#00ff66] shrink-0">
                  {t('nutrition.selectBtn')}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sağ: Seçilen Günün Öğün Listesi */}
      <div className="lg:col-span-7 bg-[#16191c] border border-white/10 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#e2e8f0]">
              {t('nutrition.mealsListTitle', { date: formattedSelectedDate })}
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5 tabular-nums">
              {t('nutrition.totalMealsLogged', { count: dailyMeals.length })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#121416] border border-white/10">
            {(['Tümü', ...MEAL_TYPES] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveMealFilter(tab)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeMealFilter === tab
                    ? 'bg-white/10 text-[#00ff66] font-semibold'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {tab === 'Tümü'
                  ? t('common.all')
                  : t(`nutrition.mealTypes.${tab}`, tab)}
              </button>
            ))}
          </div>
        </div>

        {filteredMeals.length === 0 ? (
          <EmptyStateCard
            compact
            icon={Utensils}
            title={t('nutrition.emptyMealsTitle')}
            description={t('nutrition.emptyMealsDesc')}
            className="flex-1 flex flex-col justify-center"
          />
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filteredMeals.map((meal) => (
              <div
                key={meal.id}
                className="py-3.5 flex items-start justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
                    {MEAL_ICON_MAP[meal.mealType]}
                    <span className="font-semibold text-[#e2e8f0]">
                      {t(`nutrition.mealTypes.${meal.mealType}`, meal.mealType)}
                    </span>
                    {meal.portionLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{meal.portionLabel}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#e2e8f0]">
                    {meal.foodName}
                  </p>
                  <p className="text-xs text-[#94a3b8] tabular-nums">
                    <span className="text-[#00ff66] font-semibold">
                      {meal.calories} kcal
                    </span>
                    {' · '}
                    {t('nutrition.mealCardMacros', {
                      protein: meal.proteinG,
                      carbs: meal.carbsG,
                      fat: meal.fatG,
                    })}
                  </p>
                  {meal.notes && (
                    <p className="text-xs text-[#94a3b8]">{meal.notes}</p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={busyId === meal.id}
                  onClick={() => void onDeleteMeal(meal.id)}
                  aria-label={t('nutrition.deleteMealAria')}
                  className="p-2 rounded-lg text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <BarcodeScannerModal
        isOpen={barcodeModalOpen}
        selectedDate={selectedDate}
        saving={saving}
        onClose={() => setBarcodeModalOpen(false)}
        onSaveMeal={onAddMeal}
        onPrefillForm={handlePrefillFromBarcode}
      />
    </div>
  );
}
