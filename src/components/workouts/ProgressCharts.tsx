import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useInteractiveChart } from '../../hooks/useInteractiveChart';
import type {
  FrequencyBarPoint,
  MuscleDistributionItem,
} from '../../utils/progressAnalytics';
import ChartFloatingTooltip from '../common/ChartFloatingTooltip';

export interface TrendPointItem {
  id: string;
  date: string;
  label: string;
  value: number;
  subtitle?: string;
  meta?: string;
}

interface SvgTrendLineChartProps {
  points: TrendPointItem[];
  unit: string;
  strokeColor?: string;
  gradientId: string;
  emptyTitle: string;
  emptyDescription: string;
  actionLabel?: string;
  onActionClick?: () => void;
}

export function SvgTrendLineChart({
  points,
  unit,
  strokeColor = '#00ff66',
  gradientId,
  emptyTitle,
  emptyDescription,
  actionLabel,
  onActionClick,
}: SvgTrendLineChartProps) {
  const { t } = useTranslation();

  const layout = useMemo(() => {
    const width = 620;
    const height = 220;
    const padLeft = 44;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 32;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    if (points.length === 0) {
      return {
        width,
        height,
        padLeft,
        padRight,
        padTop,
        padBottom,
        plotW,
        plotH,
        minVal: 0,
        maxVal: 100,
        yTicks: [0, 50, 100],
        coords: [] as Array<{ x: number; y: number; point: TrendPointItem }>,
        linePath: '',
        areaPath: '',
      };
    }

    const values = points.map((p) => p.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const spread = rawMax - rawMin;
    const padVal = spread === 0 ? Math.max(2, rawMax * 0.12) : spread * 0.18;
    const minVal = Math.max(0, Math.floor((rawMin - padVal) * 2) / 2);
    const maxVal = Math.ceil((rawMax + padVal) * 2) / 2;
    const valRange = Math.max(1, maxVal - minVal);

    const coords = points.map((point, idx) => {
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const y = padTop + plotH - ((point.value - minVal) / valRange) * plotH;
      return { x, y, point };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const baselineY = padTop + plotH;
    const areaPath =
      coords.length >= 2
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    const midVal = Number(((minVal + maxVal) / 2).toFixed(1));
    const yTicks = [minVal, midVal, maxVal];

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      minVal,
      maxVal,
      yTicks,
      coords,
      linePath,
      areaPath,
    };
  }, [points]);

  const pointXs = useMemo(
    () => layout.coords.map((c) => c.x),
    [layout.coords]
  );

  const {
    selectedIndex: selectedIdx,
    tooltipOpen,
    setTooltipOpen,
    selectAndOpen,
    dismissTooltip,
    handleSvgPointerDown,
    handleSvgPointerMove,
    handleSvgPointerUp,
    handleKeyDown,
    getAnchorLeftPct,
  } = useInteractiveChart({
    itemCount: points.length,
    viewBoxWidth: layout.width,
    padLeft: layout.padLeft,
    padRight: layout.padRight,
    pointXs,
  });

  if (points.length === 0) {
    return (
      <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-5 py-8 text-center space-y-2.5">
        <p className="text-xs font-semibold text-[#e2e8f0]">{emptyTitle}</p>
        <p className="text-[11px] text-[#94a3b8] max-w-md mx-auto leading-relaxed">
          {emptyDescription}
        </p>
        {actionLabel && onActionClick && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onActionClick}
              className="px-3.5 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-xs font-semibold text-[#00ff66] hover:border-[#00ff66] transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>
          </div>
        )}
      </div>
    );
  }

  const activeCoord =
    selectedIdx !== null ? layout.coords[selectedIdx] : undefined;
  const prevPoint =
    selectedIdx !== null && selectedIdx > 0 ? points[selectedIdx - 1] : null;
  const deltaFromPrev =
    activeCoord && prevPoint
      ? Number((activeCoord.point.value - prevPoint.value).toFixed(1))
      : null;
  const deltaLabel =
    deltaFromPrev !== null
      ? `${deltaFromPrev > 0 ? '+' : ''}${deltaFromPrev} ${unit}`
      : null;

  const labelStep = Math.max(1, Math.ceil(layout.coords.length / 7));

  return (
    <div className="space-y-3">
      <div
        tabIndex={0}
        role="group"
        aria-label={`${t('workouts.charts.trendAria')}${
          activeCoord
            ? ` — ${activeCoord.point.date}: ${activeCoord.point.value} ${unit}`
            : ''
        }`}
        onKeyDown={handleKeyDown}
        onFocus={() => setTooltipOpen(true)}
        onBlur={dismissTooltip}
        onMouseLeave={dismissTooltip}
        className="relative rounded-lg bg-[#121416] border border-white/[0.06] p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff66]/70"
      >
        {activeCoord && (
          <ChartFloatingTooltip
            visible={tooltipOpen}
            anchorLeftPct={getAnchorLeftPct(activeCoord.x)}
            title={
              activeCoord.point.subtitle
                ? `${activeCoord.point.date} · ${activeCoord.point.subtitle}`
                : activeCoord.point.date
            }
            primaryValue={`${activeCoord.point.value} ${unit}`}
            primaryColor={strokeColor}
            deltaLabel={deltaLabel}
            deltaPositive={
              deltaFromPrev === null
                ? null
                : deltaFromPrev > 0
                ? true
                : deltaFromPrev < 0
                ? false
                : null
            }
            details={activeCoord.point.meta ? [activeCoord.point.meta] : []}
          />
        )}

        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          style={{ touchAction: 'pan-y' }}
          className="w-full h-48 sm:h-56 overflow-visible select-none"
          role="img"
          aria-label={t('workouts.charts.trendAria')}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Yatay kılavuz çizgileri ve Y ekseni */}
          {layout.yTicks.map((tickVal, i) => {
            const valRange = Math.max(1, layout.maxVal - layout.minVal);
            const y =
              layout.padTop +
              layout.plotH -
              ((tickVal - layout.minVal) / valRange) * layout.plotH;
            return (
              <g key={i}>
                <line
                  x1={layout.padLeft}
                  y1={y}
                  x2={layout.width - layout.padRight}
                  y2={y}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray="3 4"
                />
                <text
                  x={layout.padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#94a3b8] text-[10px] tabular-nums"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {/* Alan dolgusu */}
          {layout.areaPath && (
            <path d={layout.areaPath} fill={`url(#${gradientId})`} />
          )}

          {/* Çizgi */}
          {layout.coords.length >= 2 && (
            <path
              d={layout.linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Aktif nokta dikey kılavuzu */}
          {activeCoord && (
            <line
              x1={activeCoord.x}
              y1={layout.padTop}
              x2={activeCoord.x}
              y2={layout.padTop + layout.plotH}
              stroke={strokeColor}
              strokeOpacity="0.35"
              strokeDasharray="3 3"
            />
          )}

          {/* X ekseni tarih etiketleri ve etkileşimli noktalar */}
          {layout.coords.map((c, idx) => {
            const isSelected = idx === selectedIdx;
            const showXLabel =
              idx === 0 ||
              idx === layout.coords.length - 1 ||
              idx % labelStep === 0;

            return (
              <g
                key={c.point.id}
                className="cursor-pointer"
                onMouseEnter={() => selectAndOpen(idx)}
                onClick={() => selectAndOpen(idx)}
              >
                <circle cx={c.x} cy={c.y} r={16} fill="transparent" />
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 5.5 : 3.5}
                  fill={isSelected ? strokeColor : '#121416'}
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 2.5 : 2}
                />
                {showXLabel && (
                  <text
                    x={c.x}
                    y={layout.height - 8}
                    textAnchor="middle"
                    className="fill-[#94a3b8] text-[10px] tabular-nums"
                  >
                    {c.point.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Seçili Nokta Bilgi Şeridi */}
      {activeCoord && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#94a3b8]">
            <span className="font-semibold text-[#e2e8f0] tabular-nums">
              {activeCoord.point.date}
            </span>
            {activeCoord.point.subtitle && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#e2e8f0]">
                  {activeCoord.point.subtitle}
                </span>
              </>
            )}
            {activeCoord.point.meta && (
              <>
                <span aria-hidden="true">·</span>
                <span>{activeCoord.point.meta}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            {deltaLabel && (
              <span
                className={`text-[11px] font-semibold ${
                  (deltaFromPrev ?? 0) > 0
                    ? 'text-[#00ff66]'
                    : (deltaFromPrev ?? 0) < 0
                    ? 'text-amber-400'
                    : 'text-[#94a3b8]'
                }`}
              >
                ({deltaLabel})
              </span>
            )}
            <span
              className="font-bold"
              style={{ color: strokeColor }}
            >
              {activeCoord.point.value} {unit}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

interface SvgWorkoutFrequencyChartProps {
  points: FrequencyBarPoint[];
  mode: 'weekly' | 'monthly';
}

export function SvgWorkoutFrequencyChart({
  points,
  mode,
}: SvgWorkoutFrequencyChartProps) {
  const { t } = useTranslation();

  const width = 620;
  const height = 210;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const {
    selectedIndex: selectedIdx,
    tooltipOpen,
    setTooltipOpen,
    selectAndOpen,
    dismissTooltip,
    handleSvgPointerDown,
    handleSvgPointerMove,
    handleSvgPointerUp,
    handleKeyDown,
    getAnchorLeftPct,
  } = useInteractiveChart({
    itemCount: points.length,
    viewBoxWidth: width,
    padLeft,
    padRight,
  });

  const targetVal = points[0]?.target ?? (mode === 'weekly' ? 3 : 12);
  const maxBar = Math.max(targetVal, ...points.map((p) => p.count), 1);
  const yMax = Math.ceil(maxBar * 1.2);
  const targetY = padTop + plotH - (targetVal / yMax) * plotH;
  const slotW = points.length > 0 ? plotW / points.length : plotW;
  const barW = Math.min(38, Math.max(16, slotW * 0.56));
  const selectedPoint = selectedIdx !== null ? points[selectedIdx] : undefined;
  const selectedSlotCenterX =
    selectedIdx !== null
      ? padLeft + selectedIdx * slotW + slotW / 2
      : width / 2;

  const pctOfTarget =
    selectedPoint && selectedPoint.target > 0
      ? Math.round((selectedPoint.count / selectedPoint.target) * 100)
      : 0;

  return (
    <div className="space-y-3">
      <div
        tabIndex={0}
        role="group"
        aria-label={`${t('workouts.charts.freqAria')}${
          selectedPoint
            ? ` — ${
                mode === 'weekly'
                  ? t('workouts.charts.weekOf', { label: selectedPoint.label })
                  : selectedPoint.label
              }: ${t('workouts.charts.countOfTarget', {
                count: selectedPoint.count,
                target: selectedPoint.target,
              })}`
            : ''
        }`}
        onKeyDown={handleKeyDown}
        onFocus={() => setTooltipOpen(true)}
        onBlur={dismissTooltip}
        onMouseLeave={dismissTooltip}
        className="relative rounded-lg bg-[#121416] border border-white/[0.06] p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff66]/70"
      >
        {selectedPoint && (
          <ChartFloatingTooltip
            visible={tooltipOpen}
            anchorLeftPct={getAnchorLeftPct(selectedSlotCenterX)}
            title={
              mode === 'weekly'
                ? t('workouts.charts.weekOf', { label: selectedPoint.label })
                : selectedPoint.label
            }
            primaryValue={t('workouts.charts.countOfTarget', {
              count: selectedPoint.count,
              target: selectedPoint.target,
            })}
            primaryColor={
              selectedPoint.count >= selectedPoint.target
                ? '#00ff66'
                : '#38bdf8'
            }
            deltaLabel={`${pctOfTarget}%`}
            deltaPositive={selectedPoint.count >= selectedPoint.target}
            details={[
              t('workouts.charts.setsMinutes', {
                sets: selectedPoint.sets,
                minutes: selectedPoint.minutes,
              }),
            ]}
          />
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ touchAction: 'pan-y' }}
          className="w-full h-48 sm:h-52 overflow-visible select-none"
          role="img"
          aria-label={t('workouts.charts.freqAria')}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
          {/* Yatay grid */}
          {[0, Math.round(yMax / 2), yMax].map((tick, idx) => {
            const y = padTop + plotH - (tick / yMax) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#94a3b8] text-[10px] tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Hedef kesikli çizgisi */}
          <line
            x1={padLeft}
            y1={targetY}
            x2={width - padRight}
            y2={targetY}
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeOpacity="0.75"
          />
          <text
            x={width - padRight}
            y={Math.max(12, targetY - 5)}
            textAnchor="end"
            className="fill-[#fbbf24] text-[10px] font-medium tabular-nums"
          >
            {t('workouts.charts.targetLabel', { val: targetVal })}
          </text>

          {/* Çubuklar */}
          {points.map((pt, idx) => {
            const x = padLeft + idx * slotW + (slotW - barW) / 2;
            const barH = Math.max(2, (pt.count / yMax) * plotH);
            const y = padTop + plotH - barH;
            const hitTarget = pt.count >= pt.target;
            const isSelected = idx === selectedIdx;
            const fillColor =
              pt.count === 0
                ? 'rgba(148,163,184,0.22)'
                : hitTarget
                ? '#00ff66'
                : '#38bdf8';

            return (
              <g
                key={pt.key}
                className="cursor-pointer"
                onMouseEnter={() => selectAndOpen(idx)}
                onClick={() => selectAndOpen(idx)}
              >
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={plotH}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={fillColor}
                  fillOpacity={isSelected ? 1 : 0.78}
                  stroke={isSelected ? '#e2e8f0' : 'none'}
                  strokeWidth={isSelected ? 1.2 : 0}
                />
                {pt.count > 0 && (
                  <text
                    x={x + barW / 2}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    className="fill-[#e2e8f0] text-[10px] font-semibold tabular-nums"
                  >
                    {pt.count}
                  </text>
                )}
                <text
                  x={x + barW / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[#94a3b8] text-[10px] tabular-nums"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {selectedPoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#94a3b8]">
            <span className="font-semibold text-[#e2e8f0]">
              {mode === 'weekly'
                ? t('workouts.charts.weekOf', { label: selectedPoint.label })
                : selectedPoint.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {t('workouts.charts.setsMinutes', {
                sets: selectedPoint.sets,
                minutes: selectedPoint.minutes,
              })}
            </span>
          </div>
          <span
            className={`font-bold tabular-nums ${
              selectedPoint.count >= selectedPoint.target
                ? 'text-[#00ff66]'
                : 'text-[#38bdf8]'
            }`}
          >
            {t('workouts.charts.countOfTarget', {
              count: selectedPoint.count,
              target: selectedPoint.target,
            })}
          </span>
        </div>
      )}
    </div>
  );
}

interface MuscleDistributionDonutProps {
  items: MuscleDistributionItem[];
  totalSessions: number;
  totalSets: number;
}

export function MuscleDistributionDonut({
  items,
  totalSessions,
  totalSets,
}: MuscleDistributionDonutProps) {
  const { t } = useTranslation();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const radius = 56;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    if (totalSessions <= 0) return [];
    let accumulatedRatio = 0;
    return items.map((item) => {
      const ratio = item.sessions / totalSessions;
      const dashLength = ratio * circumference;
      const dashOffset = -accumulatedRatio * circumference;
      accumulatedRatio += ratio;
      return {
        ...item,
        dashLength,
        dashOffset,
      };
    });
  }, [items, totalSessions, circumference]);

  if (totalSessions === 0 || items.length === 0) {
    return (
      <div className="rounded-lg bg-[#121416] border border-white/[0.06] px-5 py-8 text-center space-y-2">
        <p className="text-xs font-semibold text-[#e2e8f0]">
          {t('workouts.charts.donutEmptyTitle')}
        </p>
        <p className="text-[11px] text-[#94a3b8] max-w-md mx-auto">
          {t('workouts.charts.donutEmptyDesc')}
        </p>
      </div>
    );
  }

  const activeItem =
    activeIdx !== null && activeIdx >= 0 && activeIdx < items.length
      ? items[activeIdx]
      : null;

  const handleRowKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveIdx((idx + 1) % items.length);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveIdx((idx - 1 + items.length) % items.length);
    } else if (e.key === 'Escape') {
      setActiveIdx(null);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
      {/* Donut Grafik */}
      <div className="md:col-span-5 flex items-center justify-center">
        <div
          className="relative w-40 h-40"
          onMouseLeave={() => setActiveIdx(null)}
        >
          <svg
            viewBox="0 0 150 150"
            className="w-full h-full -rotate-90 select-none"
            role="img"
            aria-label={t('workouts.charts.donutAria')}
          >
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="transparent"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg, idx) => {
              const isSelected = activeIdx === idx;
              const isDimmed = activeIdx !== null && !isSelected;
              return (
                <circle
                  key={seg.group}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="transparent"
                  stroke={seg.color}
                  strokeWidth={isSelected ? strokeWidth + 3 : strokeWidth}
                  strokeOpacity={isDimmed ? 0.35 : 1}
                  strokeDasharray={`${seg.dashLength} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() =>
                    setActiveIdx((prev) => (prev === idx ? null : idx))
                  }
                />
              );
            })}
          </svg>
          <div
            aria-live="polite"
            className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4"
          >
            {activeItem ? (
              <>
                <span
                  className="font-display text-xl font-bold tabular-nums"
                  style={{ color: activeItem.color }}
                >
                  %{activeItem.pct}
                </span>
                <span className="text-[11px] font-semibold text-[#e2e8f0] truncate max-w-full">
                  {t(`common.muscles.${activeItem.group}`, {
                    defaultValue: activeItem.group,
                  })}
                </span>
                <span className="text-[10px] text-[#94a3b8] tabular-nums">
                  {activeItem.sessions} {t('workouts.charts.sessionsAndSets', { sets: activeItem.sets })}
                </span>
              </>
            ) : (
              <>
                <span className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
                  {totalSessions}
                </span>
                <span className="text-[11px] text-[#94a3b8] tabular-nums">
                  {t('workouts.charts.sessionsAndSets', { sets: totalSets })}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Dağılım Tablosu */}
      <div className="md:col-span-7 space-y-2">
        {items.map((item, idx) => {
          const isSelected = activeIdx === idx;
          return (
            <button
              key={item.group}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => setActiveIdx(idx)}
              onBlur={() => setActiveIdx(null)}
              onClick={() =>
                setActiveIdx((prev) => (prev === idx ? null : idx))
              }
              onKeyDown={(e) => handleRowKeyDown(e, idx)}
              aria-pressed={isSelected}
              className={`w-full text-left rounded-lg px-2 py-1.5 space-y-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00ff66] ${
                isSelected ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-[#e2e8f0] truncate">
                    {t(`common.muscles.${item.group}`, {
                      defaultValue: item.group,
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#94a3b8] tabular-nums shrink-0">
                  <span>
                    {t('workouts.charts.muscleRowStats', {
                      sessions: item.sessions,
                      sets: item.sets,
                      minutes: item.minutes,
                    })}
                  </span>
                  <span className="font-bold text-[#e2e8f0] w-9 text-right">
                    {item.pct}%
                  </span>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-[#121416] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(4, item.pct)}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

