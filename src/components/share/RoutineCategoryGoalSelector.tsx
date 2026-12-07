import React from 'react';
import { Dumbbell, Flame, HeartPulse, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GoalId, RoutineCategory } from '../../types/fitness';

const GOAL_IDS: GoalId[] = [
  'kas-gelistirme',
  'kilo-verme',
  'form-koruma',
  'baslangic',
];

const CATEGORIES: {
  id: RoutineCategory;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Isınma', icon: Flame },
  { id: 'Kardiyo', icon: HeartPulse },
  { id: 'Kuvvet', icon: Dumbbell },
  { id: 'Esneklik', icon: Sparkles },
];

interface RoutineCategoryGoalSelectorProps {
  category: RoutineCategory;
  goal: GoalId;
  onChangeCategory: (category: RoutineCategory) => void;
  onChangeGoal: (goal: GoalId) => void;
}

export default function RoutineCategoryGoalSelector({
  category,
  goal,
  onChangeCategory,
  onChangeGoal,
}: RoutineCategoryGoalSelectorProps) {
  const { t } = useTranslation();

  return (
    <>
      <div>
        <span className="block text-xs font-medium text-[#e2e8f0] mb-2.5">
          {t('shareWorkout.categoryLabel')}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChangeCategory(cat.id)}
                className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-lg border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                    : 'bg-[#121416] text-[#94a3b8] border-white/[0.1] hover:border-white/25 hover:text-[#e2e8f0]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t(`shareWorkout.categories.${cat.id}`, cat.id)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="block text-xs font-medium text-[#e2e8f0] mb-2.5">
          {t('shareWorkout.goalFocusLabel')}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {GOAL_IDS.map((goalId) => {
            const isSelected = goal === goalId;
            return (
              <button
                key={goalId}
                type="button"
                onClick={() => onChangeGoal(goalId)}
                className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]'
                    : 'bg-[#121416] text-[#94a3b8] border-white/[0.1] hover:border-white/25 hover:text-[#e2e8f0]'
                }`}
              >
                {t(`shareWorkout.goals.${goalId}`)}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
