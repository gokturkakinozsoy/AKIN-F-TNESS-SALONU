import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface LoadingSkeletonProps {
  variant?: 'cards' | 'rows' | 'stats' | 'detail';
  count?: number;
  label?: string;
  className?: string;
}

export function LoadingSkeleton({
  variant = 'cards',
  count = 4,
  label,
  className = '',
}: LoadingSkeletonProps) {
  const { t } = useTranslation();
  const resolvedLabel = label ?? t('common.contentLoading');
  const items = Array.from({ length: count }, (_, i) => i);

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={resolvedLabel}
      className={className}
    >
      <span className="sr-only">{resolvedLabel}</span>

      {variant === 'stats' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[#1a1d20] border border-white/[0.08] p-5 space-y-3 animate-pulse"
            >
              <div className="h-3.5 w-24 rounded bg-white/[0.08]" />
              <div className="h-8 w-20 rounded bg-white/[0.12]" />
              <div className="h-3 w-32 rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      )}

      {variant === 'rows' && (
        <div className="space-y-3">
          {items.map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[#1a1d20] border border-white/[0.08] p-4 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 max-w-full rounded bg-white/[0.1]" />
                <div className="h-3 w-72 max-w-full rounded bg-white/[0.06]" />
              </div>
              <div className="h-8 w-20 rounded-lg bg-white/[0.08] shrink-0" />
            </div>
          ))}
        </div>
      )}

      {variant === 'detail' && (
        <div className="rounded-2xl bg-[#1a1d20] border border-white/[0.08] p-6 space-y-5 animate-pulse">
          <div className="space-y-2.5">
            <div className="h-6 w-64 max-w-full rounded bg-white/[0.12]" />
            <div className="h-4 w-96 max-w-full rounded bg-white/[0.07]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="h-20 rounded-xl bg-white/[0.06]" />
            <div className="h-20 rounded-xl bg-white/[0.06]" />
            <div className="h-20 rounded-xl bg-white/[0.06]" />
          </div>
          <div className="h-36 rounded-xl bg-white/[0.05]" />
        </div>
      )}

      {variant === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[#1a1d20] border border-white/[0.08] p-5 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="h-5 w-24 rounded bg-white/[0.08]" />
                <div className="h-4 w-16 rounded bg-white/[0.06]" />
              </div>
              <div className="h-6 w-3/4 rounded bg-white/[0.12]" />
              <div className="space-y-2">
                <div className="h-3.5 w-full rounded bg-white/[0.07]" />
                <div className="h-3.5 w-5/6 rounded bg-white/[0.06]" />
              </div>
              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                <div className="h-4 w-24 rounded bg-white/[0.07]" />
                <div className="h-8 w-24 rounded-lg bg-white/[0.1]" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export interface EmptyStateCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
  compact?: boolean;
}

export function EmptyStateCard({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  className = '',
  compact = false,
}: EmptyStateCardProps) {
  return (
    <div
      className={`rounded-2xl bg-[#1a1d20]/70 border border-white/[0.08] text-center ${
        compact ? 'p-6' : 'p-10 sm:p-12'
      } ${className}`}
    >
      <div className="w-12 h-12 rounded-xl bg-[#00ff66]/10 border border-[#00ff66]/25 text-[#00ff66] flex items-center justify-center mx-auto mb-4">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold text-[#e2e8f0]">{title}</h3>
      <p className="text-sm text-[#94a3b8] mt-1.5 max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-sm font-semibold hover:bg-[#10b981] transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="min-h-[42px] px-5 py-2.5 rounded-lg bg-white/[0.06] border border-white/15 text-[#e2e8f0] text-sm font-medium hover:border-[#00ff66]/50 transition-colors cursor-pointer"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
