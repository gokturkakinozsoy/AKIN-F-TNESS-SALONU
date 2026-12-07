import React from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface RoutineEquipmentPickerProps {
  equipments: string[];
  equipmentInput: string;
  onChangeEquipmentInput: (val: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  errorMessage?: string;
}

export default function RoutineEquipmentPicker({
  equipments,
  equipmentInput,
  onChangeEquipmentInput,
  onAddTag,
  onRemoveTag,
  errorMessage,
}: RoutineEquipmentPickerProps) {
  const { t } = useTranslation();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      onAddTag();
    }
  };

  return (
    <div>
      <label
        htmlFor="equipment-tag-input"
        className="block text-xs font-medium text-[#e2e8f0] mb-2"
      >
        {t('shareWorkout.equipmentsLabel')}
      </label>

      <div className="flex items-center gap-2.5">
        <input
          id="equipment-tag-input"
          type="text"
          value={equipmentInput}
          onChange={(e) => onChangeEquipmentInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('shareWorkout.equipmentPlaceholder')}
          className="flex-1 px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
        />
        <button
          type="button"
          onClick={onAddTag}
          className="px-4 py-2.5 bg-[#121416] text-[#00ff66] border border-[#00ff66]/40 hover:border-[#00ff66] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {t('shareWorkout.addTagBtn')}
        </button>
      </div>

      {equipments.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mt-3">
          {equipments.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#121416] border border-white/[0.12] text-xs text-[#e2e8f0]"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onRemoveTag(item)}
                className="text-[#94a3b8] hover:text-amber-400 cursor-pointer"
                aria-label={t('shareWorkout.removeTagAria', { tag: item })}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {errorMessage && (
        <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
