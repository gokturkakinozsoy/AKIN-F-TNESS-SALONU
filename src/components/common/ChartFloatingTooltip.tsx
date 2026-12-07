import React from 'react';

interface ChartFloatingTooltipProps {
  visible: boolean;
  anchorLeftPct: number;
  title: string;
  primaryValue: string;
  primaryColor?: string;
  deltaLabel?: string | null;
  deltaPositive?: boolean | null;
  details?: string[];
}

export default function ChartFloatingTooltip({
  visible,
  anchorLeftPct,
  title,
  primaryValue,
  primaryColor = '#00ff66',
  deltaLabel,
  deltaPositive,
  details = [],
}: ChartFloatingTooltipProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="chart-floating-tooltip"
      style={{ left: `${anchorLeftPct}%` }}
      className="pointer-events-none absolute top-2 z-20 -translate-x-1/2 min-w-[168px] max-w-[240px] rounded-lg bg-[#0d1013]/95 border border-white/15 px-3 py-2 shadow-xl backdrop-blur-sm"
    >
      <div className="text-[11px] font-medium text-[#94a3b8] truncate">
        {title}
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-2 tabular-nums">
        <span
          className="text-sm font-bold"
          style={{ color: primaryColor }}
        >
          {primaryValue}
        </span>
        {deltaLabel && (
          <span
            className={`text-[11px] font-semibold ${
              deltaPositive === true
                ? 'text-[#00ff66]'
                : deltaPositive === false
                ? 'text-amber-400'
                : 'text-[#94a3b8]'
            }`}
          >
            {deltaLabel}
          </span>
        )}
      </div>
      {details.length > 0 && (
        <div className="mt-1 space-y-0.5 border-t border-white/[0.08] pt-1 text-[11px] text-[#cbd5e1] tabular-nums">
          {details.map((line, i) => (
            <div key={i} className="truncate">
              {line}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
