import React from 'react';
import { Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface RoutineStepsEditorProps {
  steps: string[];
  onStepChange: (index: number, value: string) => void;
  onAddStep: () => void;
  onRemoveStep: (index: number) => void;
  errorMessage?: string;
}

export default function RoutineStepsEditor({
  steps,
  onStepChange,
  onAddStep,
  onRemoveStep,
  errorMessage,
}: RoutineStepsEditorProps) {
  const { t } = useTranslation();

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="block text-xs font-medium text-[#e2e8f0]">
          {t('shareWorkout.stepsLabel')}
        </span>
        <button
          type="button"
          onClick={onAddStep}
          className="text-xs font-semibold text-[#00ff66] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('shareWorkout.addStepBtn')}</span>
        </button>
      </div>

      <div className="space-y-3">
        {steps.map((stepVal, idx) => (
          <div key={idx} className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-[#00ff66] w-6 tabular-nums shrink-0">
              {idx + 1}.
            </span>
            <input
              type="text"
              value={stepVal}
              onChange={(e) => onStepChange(idx, e.target.value)}
              placeholder={t('shareWorkout.stepPlaceholder', { index: idx + 1 })}
              className="flex-1 px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
            />
            {steps.length > 2 && (
              <button
                type="button"
                onClick={() => onRemoveStep(idx)}
                className="p-2 text-[#94a3b8] hover:text-amber-400 cursor-pointer"
                aria-label={t('shareWorkout.removeStepAria', { index: idx + 1 })}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mt-3">
        <button
          type="button"
          onClick={onAddStep}
          className="px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.1] hover:border-[#00ff66]/50 text-xs font-semibold text-[#e2e8f0] transition-colors cursor-pointer"
        >
          {t('shareWorkout.addStepBtn')}
        </button>
      </div>

      {errorMessage && (
        <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
