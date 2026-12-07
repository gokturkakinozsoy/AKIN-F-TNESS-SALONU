import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

interface UseInteractiveChartOptions {
  itemCount: number;
  viewBoxWidth: number;
  padLeft: number;
  padRight: number;
  /** X-coordinates in viewBox units for scatter/line points, or omit to use evenly spaced slots */
  pointXs?: number[];
  controlledIndex?: number | null;
  onControlledIndexChange?: (idx: number | null) => void;
}

export function useInteractiveChart({
  itemCount,
  viewBoxWidth,
  padLeft,
  padRight,
  pointXs,
  controlledIndex,
  onControlledIndexChange,
}: UseInteractiveChartOptions) {
  const isControlled = controlledIndex !== undefined;
  const [internalIndex, setInternalIndex] = useState<number | null>(null);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const isDraggingRef = useRef(false);

  const rawIndex = isControlled ? controlledIndex : internalIndex;

  const selectedIndex: number | null =
    itemCount === 0
      ? null
      : rawIndex !== null && rawIndex >= 0 && rawIndex < itemCount
      ? rawIndex
      : itemCount - 1;

  useEffect(() => {
    if (itemCount === 0) {
      setTooltipOpen(false);
    }
  }, [itemCount]);

  const setActiveIndex = useCallback(
    (idx: number | null) => {
      if (isControlled) {
        onControlledIndexChange?.(idx);
      } else {
        setInternalIndex(idx);
      }
    },
    [isControlled, onControlledIndexChange]
  );

  const selectAndOpen = useCallback(
    (idx: number) => {
      if (itemCount <= 0) return;
      const clamped = Math.max(0, Math.min(itemCount - 1, idx));
      setActiveIndex(clamped);
      setTooltipOpen(true);
    },
    [itemCount, setActiveIndex]
  );

  const dismissTooltip = useCallback(() => {
    setTooltipOpen(false);
    isDraggingRef.current = false;
  }, []);

  const resolveNearestIndex = useCallback(
    (clientX: number, svgEl: SVGSVGElement): number | null => {
      if (itemCount <= 0) return null;
      const rect = svgEl.getBoundingClientRect();
      if (rect.width <= 0) return null;
      const ratioX = (clientX - rect.left) / rect.width;
      const svgX = ratioX * viewBoxWidth;
      const plotW = Math.max(1, viewBoxWidth - padLeft - padRight);

      if (pointXs && pointXs.length === itemCount) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < pointXs.length; i++) {
          const dist = Math.abs(pointXs[i] - svgX);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        return bestIdx;
      }

      const clampedSvgX = Math.max(
        padLeft,
        Math.min(padLeft + plotW, svgX)
      );
      const slotW = plotW / itemCount;
      const slotIdx = Math.floor((clampedSvgX - padLeft) / slotW);
      return Math.max(0, Math.min(itemCount - 1, slotIdx));
    },
    [itemCount, padLeft, padRight, pointXs, viewBoxWidth]
  );

  const handleSvgPointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (itemCount <= 0) return;
      isDraggingRef.current = true;
      const idx = resolveNearestIndex(e.clientX, e.currentTarget);
      if (idx !== null) selectAndOpen(idx);
    },
    [itemCount, resolveNearestIndex, selectAndOpen]
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (itemCount <= 0) return;
      if (e.pointerType !== 'mouse' && !isDraggingRef.current) return;
      const idx = resolveNearestIndex(e.clientX, e.currentTarget);
      if (idx !== null) selectAndOpen(idx);
    },
    [itemCount, resolveNearestIndex, selectAndOpen]
  );

  const handleSvgPointerUp = useCallback(() => {
    isDraggingRef.current = false;
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (itemCount <= 0) return;
      const current = selectedIndex ?? itemCount - 1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = tooltipOpen
          ? Math.min(itemCount - 1, current + 1)
          : current;
        selectAndOpen(next);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        const prev = tooltipOpen ? Math.max(0, current - 1) : Math.max(0, current - 1);
        selectAndOpen(prev);
      } else if (e.key === 'Home') {
        e.preventDefault();
        selectAndOpen(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        selectAndOpen(itemCount - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setTooltipOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (tooltipOpen) {
          e.preventDefault();
          setTooltipOpen(false);
        }
      }
    },
    [itemCount, selectAndOpen, selectedIndex, tooltipOpen]
  );

  const getAnchorLeftPct = useCallback(
    (svgX: number) => {
      const pct = (svgX / viewBoxWidth) * 100;
      return Math.max(14, Math.min(86, pct));
    },
    [viewBoxWidth]
  );

  return {
    selectedIndex,
    tooltipOpen,
    setTooltipOpen,
    selectAndOpen,
    dismissTooltip,
    handleSvgPointerDown,
    handleSvgPointerMove,
    handleSvgPointerUp,
    handleKeyDown,
    getAnchorLeftPct,
  };
}
