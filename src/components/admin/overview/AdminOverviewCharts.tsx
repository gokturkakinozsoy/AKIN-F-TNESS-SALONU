import React from 'react';
import { useTranslation } from 'react-i18next';
import { useInteractiveChart } from '../../../hooks/useInteractiveChart';
import type { AdminOverviewAnalytics } from '../../../utils/adminAnalytics';
import { formatCurrencyTry } from '../../../utils/membershipHelpers';
import ChartFloatingTooltip from '../../common/ChartFloatingTooltip';

export function RegistrationSvgChart({
  points,
  activeIdx,
  onHover,
}: {
  points: AdminOverviewAnalytics['registrationStats']['monthlySeries'];
  activeIdx: number | null;
  onHover: (idx: number | null) => void;
}) {
  const { t } = useTranslation();
  const width = 560;
  const height = 210;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const {
    selectedIndex: resolvedIdx,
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
    controlledIndex: activeIdx,
    onControlledIndexChange: onHover,
  });

  const maxVal = Math.max(
    1,
    ...points.map((p) => Math.max(p.newUsers, p.newMemberships))
  );
  const yMax = Math.max(2, Math.ceil(maxVal * 1.25));
  const slotW = points.length > 0 ? plotW / points.length : plotW;
  const barW = Math.min(20, Math.max(7, slotW * 0.34));
  const selected = resolvedIdx !== null ? points[resolvedIdx] : undefined;
  const selectedCenterX =
    resolvedIdx !== null ? padLeft + resolvedIdx * slotW + slotW / 2 : width / 2;
  const labelStep = points.length > 8 ? 2 : 1;

  const conversionPct =
    selected && selected.newUsers > 0
      ? Math.round((selected.newMemberships / selected.newUsers) * 100)
      : null;

  return (
    <div className="space-y-2.5">
      <div
        tabIndex={0}
        role="group"
        aria-label={`${t('admin.overview.regChartAria')}${
          selected
            ? ` — ${selected.fullLabel}: ${selected.newUsers} ${t(
                'admin.overview.newRegistrationsWord'
              )}, ${selected.newMemberships} ${t(
                'admin.overview.firstMembershipsWord'
              )}`
            : ''
        }`}
        onKeyDown={handleKeyDown}
        onFocus={() => setTooltipOpen(true)}
        onBlur={dismissTooltip}
        onMouseLeave={dismissTooltip}
        className="relative rounded-lg bg-[#121416] border border-white/[0.06] p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff66]/70"
      >
        {selected && (
          <ChartFloatingTooltip
            visible={tooltipOpen}
            anchorLeftPct={getAnchorLeftPct(selectedCenterX)}
            title={selected.fullLabel}
            primaryValue={`${selected.newUsers} ${t('admin.overview.newRegistrationsWord')}`}
            primaryColor="#00ff66"
            deltaLabel={
              conversionPct !== null
                ? t('admin.overview.conversionPctBadge', { pct: conversionPct })
                : null
            }
            deltaPositive={conversionPct !== null ? conversionPct > 0 : null}
            details={[
              `${selected.newMemberships} ${t('admin.overview.firstMembershipsWord')}`,
              ...(selected.inferredUsers > 0
                ? [
                    t('admin.overview.regExactInferredTooltip', {
                      exact: selected.exactUsers,
                      inferred: selected.inferredUsers,
                    }),
                  ]
                : []),
            ]}
          />
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ touchAction: 'pan-y' }}
          className="w-full h-44 sm:h-48 overflow-visible select-none"
          role="img"
          aria-label={t('admin.overview.regChartAria')}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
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
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#94a3b8] text-[10px] tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {points.map((pt, idx) => {
            const cx = padLeft + idx * slotW + slotW / 2;
            const userBarH =
              pt.newUsers > 0 ? Math.max(3, (pt.newUsers / yMax) * plotH) : 1.5;
            const memBarH =
              pt.newMemberships > 0
                ? Math.max(3, (pt.newMemberships / yMax) * plotH)
                : 1.5;
            const isSelected = idx === resolvedIdx;
            const showLabel =
              idx === 0 || idx === points.length - 1 || idx % labelStep === 0;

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
                  fill={isSelected ? 'rgba(255,255,255,0.03)' : 'transparent'}
                  rx={4}
                />
                <rect
                  x={cx - barW - 1.5}
                  y={padTop + plotH - userBarH}
                  width={barW}
                  height={userBarH}
                  rx={3}
                  fill="#00ff66"
                  fillOpacity={pt.newUsers === 0 ? 0.16 : isSelected ? 1 : 0.8}
                />
                <rect
                  x={cx + 1.5}
                  y={padTop + plotH - memBarH}
                  width={barW}
                  height={memBarH}
                  rx={3}
                  fill="#38bdf8"
                  fillOpacity={
                    pt.newMemberships === 0 ? 0.16 : isSelected ? 1 : 0.8
                  }
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-[#94a3b8] text-[10px] tabular-nums"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs tabular-nums">
          <span className="font-semibold text-[#e2e8f0]">
            {selected.fullLabel}
          </span>
          <span className="text-[#94a3b8]">
            <strong className="text-[#00ff66]">{selected.newUsers}</strong>{' '}
            {t('admin.overview.newRegistrationsWord')} ·{' '}
            <strong className="text-[#38bdf8]">
              {selected.newMemberships}
            </strong>{' '}
            {t('admin.overview.firstMembershipsWord')}
          </span>
        </div>
      )}
    </div>
  );
}

export function MonthlyRevenueSvgChart({
  points,
  activeIdx,
  onHover,
}: {
  points: AdminOverviewAnalytics['revenueStats']['monthlySeries'];
  activeIdx: number | null;
  onHover: (idx: number | null) => void;
}) {
  const { t } = useTranslation();
  const width = 560;
  const height = 210;
  const padLeft = 56;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const {
    selectedIndex: resolvedIdx,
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
    controlledIndex: activeIdx,
    onControlledIndexChange: onHover,
  });

  const maxVal = Math.max(1000, ...points.map((p) => p.revenueTry));
  const yMax = Math.ceil((maxVal * 1.2) / 500) * 500;
  const slotW = points.length > 0 ? plotW / points.length : plotW;
  const barW = Math.min(44, Math.max(18, slotW * 0.52));
  const selected = resolvedIdx !== null ? points[resolvedIdx] : undefined;
  const prevRev =
    resolvedIdx !== null && resolvedIdx > 0 ? points[resolvedIdx - 1] : null;
  const revDeltaPct =
    selected && prevRev && prevRev.revenueTry > 0
      ? Math.round(
          ((selected.revenueTry - prevRev.revenueTry) / prevRev.revenueTry) *
            100
        )
      : null;
  const selectedCenterX =
    resolvedIdx !== null ? padLeft + resolvedIdx * slotW + slotW / 2 : width / 2;

  return (
    <div className="space-y-2.5">
      <div
        tabIndex={0}
        role="group"
        aria-label={`${t('admin.overview.revChartAria')}${
          selected
            ? ` — ${selected.label}: ${formatCurrencyTry(selected.revenueTry)}`
            : ''
        }`}
        onKeyDown={handleKeyDown}
        onFocus={() => setTooltipOpen(true)}
        onBlur={dismissTooltip}
        onMouseLeave={dismissTooltip}
        className="relative rounded-lg bg-[#121416] border border-white/[0.06] p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff66]/70"
      >
        {selected && (
          <ChartFloatingTooltip
            visible={tooltipOpen}
            anchorLeftPct={getAnchorLeftPct(selectedCenterX)}
            title={t('admin.overview.revTxCount', {
              label: selected.label,
              count: selected.txCount,
            })}
            primaryValue={formatCurrencyTry(selected.revenueTry)}
            primaryColor="#00ff66"
            deltaLabel={
              revDeltaPct !== null
                ? `${revDeltaPct >= 0 ? '+' : ''}${revDeltaPct}%`
                : null
            }
            deltaPositive={revDeltaPct !== null ? revDeltaPct >= 0 : null}
            details={[
              `${t('admin.overview.newShort')} ${formatCurrencyTry(
                selected.newRevenueTry
              )} (${selected.newCount})`,
              `${t('admin.overview.renewalShort')} ${formatCurrencyTry(
                selected.renewalRevenueTry
              )} (${selected.renewalCount})`,
            ]}
          />
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ touchAction: 'pan-y' }}
          className="w-full h-44 sm:h-48 overflow-visible select-none"
          role="img"
          aria-label={t('admin.overview.revChartAria')}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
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
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#94a3b8] text-[10px] tabular-nums"
                >
                  {tick >= 1000
                    ? `${(tick / 1000).toFixed(0)}${t('admin.overview.thousandShort')}`
                    : `${tick} ${t('admin.overview.currencySuffix')}`}
                </text>
              </g>
            );
          })}

          {points.map((pt, idx) => {
            const x = padLeft + idx * slotW + (slotW - barW) / 2;
            const totalH =
              pt.revenueTry > 0
                ? Math.max(3, (pt.revenueTry / yMax) * plotH)
                : 2;
            const renewalH =
              pt.revenueTry > 0
                ? (pt.renewalRevenueTry / pt.revenueTry) * totalH
                : 0;
            const newH = Math.max(0, totalH - renewalH);
            const isSelected = idx === resolvedIdx;

            return (
              <g
                key={pt.monthKey}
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
                {pt.revenueTry === 0 ? (
                  <rect
                    x={x}
                    y={padTop + plotH - 2}
                    width={barW}
                    height={2}
                    rx={2}
                    fill="rgba(148,163,184,0.2)"
                  />
                ) : (
                  <>
                    {newH > 0 && (
                      <rect
                        x={x}
                        y={padTop + plotH - newH}
                        width={barW}
                        height={newH}
                        rx={renewalH === 0 ? 4 : 0}
                        fill="#00ff66"
                        fillOpacity={isSelected ? 1 : 0.82}
                      />
                    )}
                    {renewalH > 0 && (
                      <rect
                        x={x}
                        y={padTop + plotH - newH - renewalH}
                        width={barW}
                        height={renewalH}
                        rx={3}
                        fill="#38bdf8"
                        fillOpacity={isSelected ? 1 : 0.82}
                      />
                    )}
                  </>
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

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs tabular-nums">
          <span className="font-semibold text-[#e2e8f0]">
            {t('admin.overview.revTxCount', {
              label: selected.label,
              count: selected.txCount,
            })}
          </span>
          <span className="font-bold text-[#00ff66]">
            {formatCurrencyTry(selected.revenueTry)}{' '}
            <span className="font-normal text-[#94a3b8]">
              {t('admin.overview.revNewRenewal', {
                newCount: selected.newCount,
                renewalCount: selected.renewalCount,
              })}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

export function VisitSvgChart({
  points,
  activeIdx,
  onHover,
}: {
  points: AdminOverviewAnalytics['visitStats']['dailySeries'];
  activeIdx: number | null;
  onHover: (idx: number | null) => void;
}) {
  const { t } = useTranslation();
  const width = 580;
  const height = 210;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const {
    selectedIndex: resolvedIdx,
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
    controlledIndex: activeIdx,
    onControlledIndexChange: onHover,
  });

  const maxVal = Math.max(1, ...points.map((p) => p.totalVisits));
  const yMax = Math.max(2, Math.ceil(maxVal * 1.25));
  const slotW = points.length > 0 ? plotW / points.length : plotW;
  const barW = Math.min(34, Math.max(12, slotW * 0.56));
  const selected = resolvedIdx !== null ? points[resolvedIdx] : undefined;
  const selectedCenterX =
    resolvedIdx !== null ? padLeft + resolvedIdx * slotW + slotW / 2 : width / 2;
  const labelStep = points.length > 10 ? Math.ceil(points.length / 7) : 1;

  const qrPct =
    selected && selected.totalVisits > 0
      ? Math.round((selected.qrVisits / selected.totalVisits) * 100)
      : null;

  return (
    <div className="space-y-2.5">
      <div
        tabIndex={0}
        role="group"
        aria-label={`${t('admin.overview.visitsChartAria')}${
          selected
            ? ` — ${selected.fullLabel}: ${selected.totalVisits} ${t(
                'admin.overview.visitsEntriesWord'
              )}`
            : ''
        }`}
        onKeyDown={handleKeyDown}
        onFocus={() => setTooltipOpen(true)}
        onBlur={dismissTooltip}
        onMouseLeave={dismissTooltip}
        className="relative rounded-lg bg-[#121416] border border-white/[0.06] p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
      >
        {selected && (
          <ChartFloatingTooltip
            visible={tooltipOpen}
            anchorLeftPct={getAnchorLeftPct(selectedCenterX)}
            title={selected.fullLabel}
            primaryValue={`${selected.totalVisits} ${t('admin.overview.visitsEntriesWord')}`}
            primaryColor="#38bdf8"
            deltaLabel={qrPct !== null ? `QR %${qrPct}` : null}
            deltaPositive={qrPct !== null ? qrPct >= 50 : null}
            details={[
              t('admin.overview.visitsUniqueCountLine', {
                count: selected.uniqueVisitors,
              }),
              t('admin.overview.visitsChannelBreakdown', {
                qr: selected.qrVisits,
                manual: selected.manualVisits,
              }),
            ]}
          />
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ touchAction: 'pan-y' }}
          className="w-full h-44 sm:h-48 overflow-visible select-none"
          role="img"
          aria-label={t('admin.overview.visitsChartAria')}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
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
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#94a3b8] text-[10px] tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {points.map((pt, idx) => {
            const x = padLeft + idx * slotW + (slotW - barW) / 2;
            const barH =
              pt.totalVisits > 0
                ? Math.max(3, (pt.totalVisits / yMax) * plotH)
                : 2;
            const y = padTop + plotH - barH;
            const isSelected = idx === resolvedIdx;
            const showLabel =
              idx === 0 || idx === points.length - 1 || idx % labelStep === 0;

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
                  fill={
                    pt.totalVisits === 0 ? 'rgba(148,163,184,0.2)' : '#38bdf8'
                  }
                  fillOpacity={
                    pt.totalVisits === 0 ? 1 : isSelected ? 1 : 0.78
                  }
                  stroke={isSelected && pt.totalVisits > 0 ? '#e2e8f0' : 'none'}
                  strokeWidth={isSelected ? 1 : 0}
                />
                {showLabel && (
                  <text
                    x={x + barW / 2}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-[#94a3b8] text-[10px] tabular-nums"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs tabular-nums">
          <span className="font-semibold text-[#e2e8f0]">
            {t('admin.overview.visitsUniqueVisitors', {
              label: selected.fullLabel,
              count: selected.uniqueVisitors,
            })}
          </span>
          <span className="text-[#94a3b8]">
            <strong className="text-[#38bdf8]">{selected.totalVisits}</strong>{' '}
            {t('admin.overview.visitsEntriesWord')}{' '}
            {t('admin.overview.visitsChannelBreakdown', {
              qr: selected.qrVisits,
              manual: selected.manualVisits,
            })}
          </span>
        </div>
      )}
    </div>
  );
}

