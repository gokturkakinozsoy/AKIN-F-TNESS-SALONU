import React from 'react';
import { CalendarRange } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ProgressRangePreset } from '../../utils/progressAnalytics';

export interface GenericDateRangeValue<T extends string = ProgressRangePreset> {
  preset?: T;
  startDate?: string;
  endDate?: string;
}

interface AnalyticsDateRangePickerProps<T extends string = ProgressRangePreset> {
  value: GenericDateRangeValue<T>;
  onChange: (next: GenericDateRangeValue<T>) => void;
  presets?: T[];
  compact?: boolean;
  idPrefix?: string;
}

const DEFAULT_PRESETS: ProgressRangePreset[] = [
  '7d',
  '1m',
  '3m',
  '6m',
  'all',
  'custom',
];

const PRESET_KEY_MAP: Record<string, string> = {
  '7d': 'workouts.analytics.range7d',
  '14d': 'admin.overview.range14d',
  '30d': 'admin.overview.range30d',
  '1m': 'workouts.analytics.range1m',
  '3m': 'workouts.analytics.range3m',
  '6m': 'workouts.analytics.range6m',
  all: 'workouts.analytics.rangeAll',
  custom: 'workouts.analytics.rangeCustom',
};

export default function AnalyticsDateRangePicker<
  T extends string = ProgressRangePreset,
>({
  value,
  onChange,
  presets = DEFAULT_PRESETS as unknown as T[],
  compact = false,
  idPrefix = 'analytics-range',
}: AnalyticsDateRangePickerProps<T>) {
  const { t } = useTranslation();
  const activePreset = value.preset || ('3m' as T);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={t('workouts.analytics.dateRangeGroupAria')}
        className="inline-flex flex-wrap rounded-lg bg-[#121416] border border-white/[0.08] p-0.5"
      >
        {presets.map((preset) => {
          const isSelected = activePreset === preset;
          const labelKey = PRESET_KEY_MAP[preset] || 'workouts.analytics.rangeCustom';
          return (
            <button
              key={preset}
              type="button"
              onClick={() =>
                onChange({
                  preset,
                  startDate: preset === 'custom' ? value.startDate || '' : undefined,
                  endDate: preset === 'custom' ? value.endDate || '' : undefined,
                })
              }
              aria-pressed={isSelected}
              className={`${
                compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
              } rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                isSelected
                  ? 'bg-white/15 text-[#e2e8f0]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {preset === 'custom' && (
                <CalendarRange className="w-3 h-3 shrink-0" />
              )}
              <span>{t(labelKey)}</span>
            </button>
          );
        })}
      </div>

      {activePreset === 'custom' && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <label htmlFor={`${idPrefix}-start`} className="sr-only">
            {t('workouts.analytics.customStartDateLabel')}
          </label>
          <input
            id={`${idPrefix}-start`}
            type="date"
            value={value.startDate || ''}
            onChange={(e) =>
              onChange({
                preset: 'custom' as T,
                startDate: e.target.value,
                endDate: value.endDate || '',
              })
            }
            aria-label={t('workouts.analytics.customStartDateLabel')}
            className="px-2 py-1 rounded-md bg-[#121416] border border-white/[0.12] text-[11px] text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
          />
          <span className="text-[#94a3b8]">–</span>
          <label htmlFor={`${idPrefix}-end`} className="sr-only">
            {t('workouts.analytics.customEndDateLabel')}
          </label>
          <input
            id={`${idPrefix}-end`}
            type="date"
            value={value.endDate || ''}
            onChange={(e) =>
              onChange({
                preset: 'custom' as T,
                startDate: value.startDate || '',
                endDate: e.target.value,
              })
            }
            aria-label={t('workouts.analytics.customEndDateLabel')}
            className="px-2 py-1 rounded-md bg-[#121416] border border-white/[0.12] text-[11px] text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
          />
        </div>
      )}
    </div>
  );
}
