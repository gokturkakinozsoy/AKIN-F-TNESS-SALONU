import React from 'react';
import { useTranslation } from 'react-i18next';
import { User as UserIcon } from 'lucide-react';
import type { SharedRoutineDoc } from '../../../MyWorkoutsPage';
import { formatAdminTimestamp } from '../../../hooks/useAdminPanelData';

interface ReviewedRoutinesHistorySectionProps {
  filteredHistory: SharedRoutineDoc[];
  resolvedAdminName: string;
  busyId: string | null;
  onPreview: (routine: SharedRoutineDoc) => void;
}

export default function ReviewedRoutinesHistorySection({
  filteredHistory,
  resolvedAdminName,
  busyId,
  onPreview,
}: ReviewedRoutinesHistorySectionProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  if (filteredHistory.length === 0) return null;

  return (
    <div className="pt-6 border-t border-white/[0.08] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#e2e8f0]">
            {t('admin.routinesMod.recentDecisionsTitle', {
              count: filteredHistory.length,
            })}
          </h2>
          <p className="text-xs text-[#94a3b8]">
            {t('admin.routinesMod.recentDecisionsDesc')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredHistory.map((item) => {
          const isBusy = busyId === item.id;
          return (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-[#1a1d20] border border-white/[0.08] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs text-[#00ff66] font-semibold">
                    {t(`common.categories.${item.category}`, {
                      defaultValue: item.category,
                    })}{' '}
                    ·{' '}
                    {t('admin.routinesMod.durationMin', {
                      min: item.durationMin,
                    })}
                  </span>
                  <h3 className="text-sm font-bold text-[#e2e8f0] mt-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    {t('admin.routinesMod.sharedByPrefix', {
                      name: item.authorName,
                    })}
                  </p>
                </div>

                <span
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 ${
                    item.status === 'yayında'
                      ? 'bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/40'
                      : 'bg-red-500/15 text-red-400 border border-red-500/35'
                  }`}
                >
                  {item.status === 'yayında'
                    ? t('admin.routinesMod.statusPublished')
                    : t('admin.routinesMod.statusRejected')}
                </span>
              </div>

              {item.status === 'reddedildi' && item.rejectionReason && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/25 rounded-lg p-2.5">
                  <strong>{t('admin.routinesMod.rejectionReasonLabel')}</strong>{' '}
                  {item.rejectionReason}
                </p>
              )}

              <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
                <span className="inline-flex items-center gap-1 text-[#e2e8f0]">
                  <UserIcon className="w-3 h-3 text-[#00ff66]" />
                  <span>
                    {t('admin.routinesMod.decidedByPrefix')}{' '}
                    <strong>{item.reviewedBy || resolvedAdminName}</strong>
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums">
                    {formatAdminTimestamp(
                      item.reviewedAt || item.createdAt,
                      locale,
                      t('admin.backup.justNow')
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPreview(item)}
                    disabled={isBusy}
                    className="px-2 py-1 rounded bg-[#121416] border border-white/[0.1] text-[#cbd5e1] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors cursor-pointer"
                  >
                    {t('admin.routinesMod.reviewUpdateBtn')}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
