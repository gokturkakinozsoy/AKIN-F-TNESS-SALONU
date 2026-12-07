import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Eye,
  Square,
  XCircle,
} from 'lucide-react';
import type { SharedRoutineDoc } from '../../../MyWorkoutsPage';
import { formatAdminTimestamp } from '../../../hooks/useAdminPanelData';

interface PendingRoutinesQueueSectionProps {
  loading: boolean;
  totalPendingCount: number;
  filteredPending: SharedRoutineDoc[];
  busyId: string | null;
  isBulkBusy: boolean;
  rejectionInputs: Record<string, string>;
  rejectionErrors: Record<string, string>;
  onChangeRejectionInput: (routineId: string, value: string) => void;
  onPreview: (routine: SharedRoutineDoc) => void;
  onApprove: (routine: SharedRoutineDoc) => void;
  onReject: (routine: SharedRoutineDoc) => void;
  onBulkRoutineDecision?: (
    routines: SharedRoutineDoc[],
    decision: 'yayında' | 'reddedildi',
    sharedRejectionReason?: string
  ) => Promise<number>;
  onBulkStatusMessage: (feedback: string, error: string) => void;
}

export default function PendingRoutinesQueueSection({
  loading,
  totalPendingCount,
  filteredPending,
  busyId,
  isBulkBusy,
  rejectionInputs,
  rejectionErrors,
  onChangeRejectionInput,
  onPreview,
  onApprove,
  onReject,
  onBulkRoutineDecision,
  onBulkStatusMessage,
}: PendingRoutinesQueueSectionProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';
  const [selectedRoutineIds, setSelectedRoutineIds] = useState<string[]>([]);
  const [bulkRejectReason, setBulkRejectReason] = useState('');

  const selectedPendingRoutines = useMemo(
    () => filteredPending.filter((r) => selectedRoutineIds.includes(r.id)),
    [filteredPending, selectedRoutineIds]
  );

  const toggleSelectRoutine = (routineId: string) => {
    setSelectedRoutineIds((prev) =>
      prev.includes(routineId)
        ? prev.filter((id) => id !== routineId)
        : [...prev, routineId]
    );
  };

  const toggleSelectAllPending = () => {
    const allFilteredIds = filteredPending.map((r) => r.id);
    const allSelected =
      allFilteredIds.length > 0 &&
      allFilteredIds.every((id) => selectedRoutineIds.includes(id));
    setSelectedRoutineIds(allSelected ? [] : allFilteredIds);
  };

  const handleBulkRoutineRun = async (decision: 'yayında' | 'reddedildi') => {
    if (!onBulkRoutineDecision || selectedPendingRoutines.length === 0) return;
    onBulkStatusMessage('', '');
    try {
      const count = await onBulkRoutineDecision(
        selectedPendingRoutines,
        decision,
        decision === 'reddedildi' ? bulkRejectReason : undefined
      );
      if (count > 0) {
        setSelectedRoutineIds([]);
        if (decision === 'reddedildi') setBulkRejectReason('');
        onBulkStatusMessage(
          t('admin.routinesMod.bulkDecisionDone', {
            count,
            action:
              decision === 'yayında'
                ? t('admin.routinesMod.bulkActionApproved')
                : t('admin.routinesMod.bulkActionRejected'),
          }),
          ''
        );
      }
    } catch (err) {
      onBulkStatusMessage(
        '',
        err instanceof Error
          ? err.message
          : t('admin.routinesMod.bulkActionError')
      );
    }
  };

  return (
    <>
      {filteredPending.length > 0 && onBulkRoutineDecision && (
        <div className="bg-[#1a1d20] border border-white/[0.1] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAllPending}
              className="px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {filteredPending.every((r) =>
                selectedRoutineIds.includes(r.id)
              ) ? (
                <CheckSquare className="w-4 h-4 text-[#00ff66]" />
              ) : (
                <Square className="w-4 h-4 text-[#94a3b8]" />
              )}
              <span>
                {filteredPending.every((r) => selectedRoutineIds.includes(r.id))
                  ? t('admin.routinesMod.clearSelection')
                  : t('admin.routinesMod.selectAllPending', {
                      count: filteredPending.length,
                    })}
              </span>
            </button>

            <span className="text-xs text-[#94a3b8] tabular-nums">
              {t('admin.routinesMod.selectedCount', {
                count: selectedPendingRoutines.length,
              })}
            </span>
          </div>

          {selectedPendingRoutines.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-2xl">
              <input
                type="text"
                value={bulkRejectReason}
                onChange={(e) => setBulkRejectReason(e.target.value)}
                placeholder={t('admin.routinesMod.bulkRejectPlaceholder')}
                className="flex-1 px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.12] text-xs text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isBulkBusy}
                  onClick={() => void handleBulkRoutineRun('yayında')}
                  className="px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {t('admin.routinesMod.approveSelected', {
                      count: selectedPendingRoutines.length,
                    })}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isBulkBusy}
                  onClick={() => void handleBulkRoutineRun('reddedildi')}
                  className="px-3.5 py-2 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>
                    {t('admin.routinesMod.rejectSelected', {
                      count: selectedPendingRoutines.length,
                    })}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
          {t('admin.routinesMod.loadingQueue')}
        </div>
      ) : filteredPending.length === 0 ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center space-y-2">
          <Check className="w-7 h-7 text-[#00ff66] mx-auto" />
          <p className="text-sm font-semibold text-[#e2e8f0]">
            {totalPendingCount === 0
              ? t('admin.routinesMod.emptyQueueAll')
              : t('admin.routinesMod.emptyQueueFiltered')}
          </p>
          <p className="text-xs text-[#94a3b8]">
            {t('admin.routinesMod.emptyQueueHint')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredPending.map((routine, index) => {
            const isBusy = busyId === routine.id || isBulkBusy;
            const reasonError = rejectionErrors[routine.id];
            const isSelected = selectedRoutineIds.includes(routine.id);

            return (
              <article
                key={routine.id}
                className={`bg-[#1a1d20] border rounded-xl p-6 space-y-4 transition-colors ${
                  isSelected
                    ? 'border-[#00ff66]/55'
                    : 'border-white/[0.08]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {onBulkRoutineDecision && (
                      <button
                        type="button"
                        onClick={() => toggleSelectRoutine(routine.id)}
                        aria-label={t('admin.routinesMod.selectRoutineAria', {
                          title: routine.title,
                        })}
                        className="mt-1 p-1.5 rounded-lg bg-[#121416] border border-white/[0.12] hover:border-[#00ff66] cursor-pointer shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#00ff66]" />
                        ) : (
                          <Square className="w-4 h-4 text-[#94a3b8]" />
                        )}
                      </button>
                    )}

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                        <span className="px-2 py-0.5 rounded bg-[#121416] border border-white/[0.1] text-[#00ff66] font-semibold tabular-nums">
                          {t('admin.routinesMod.queueOrderBadge', {
                            index: index + 1,
                          })}
                        </span>
                        <span>·</span>
                        <span className="text-[#00ff66] font-semibold">
                          {t(`common.categories.${routine.category}`, {
                            defaultValue: routine.category,
                          })}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {t('admin.routinesMod.durationMin', {
                            min: routine.durationMin,
                          })}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5" />
                          {t('admin.routinesMod.weeklyDays', {
                            days: routine.targetDays,
                          })}
                        </span>
                        <span>·</span>
                        <span>
                          {t('admin.routinesMod.authorPrefix', {
                            name: routine.authorName,
                          })}
                        </span>
                        {routine.createdAt?.seconds && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums">
                              {t('admin.routinesMod.submittedPrefix', {
                                date: formatAdminTimestamp(
                                  routine.createdAt,
                                  locale,
                                  t('admin.backup.justNow')
                                ),
                              })}
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="text-xl font-bold text-[#e2e8f0]">
                        {routine.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 self-start">
                    <span className="px-3 py-1.5 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                      {t('admin.routinesMod.statusPending')}
                    </span>

                    <button
                      type="button"
                      onClick={() => onPreview(routine)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.14] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('admin.routinesMod.previewBtn')}</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#121416] border border-white/[0.06] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#94a3b8]">
                      {t('admin.routinesMod.equipmentsLabel')}
                    </span>
                    {routine.equipments?.map((eq, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded bg-[#1a1d20] border border-white/[0.08] text-xs text-[#e2e8f0]"
                      >
                        {eq}
                      </span>
                    ))}
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                      {t('admin.routinesMod.stepsLabel', {
                        count: routine.steps?.length || 0,
                      })}
                    </span>
                    <ol className="list-decimal list-inside text-xs sm:text-sm text-[#e2e8f0]/90 space-y-1">
                      {routine.steps?.map((st, i) => (
                        <li key={i} className="leading-relaxed">
                          {st}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] space-y-2">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <input
                        type="text"
                        value={rejectionInputs[routine.id] ?? ''}
                        onChange={(e) =>
                          onChangeRejectionInput(routine.id, e.target.value)
                        }
                        placeholder={t(
                          'admin.routinesMod.rejectReasonPlaceholder'
                        )}
                        className={`w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border text-xs text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none ${
                          reasonError
                            ? 'border-red-400 focus:border-red-400'
                            : 'border-white/[0.1] focus:border-[#00ff66]'
                        }`}
                      />
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onApprove(routine)}
                        className="px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t('admin.routinesMod.approveBtn')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onReject(routine)}
                        className="px-4 py-2.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t('admin.routinesMod.rejectBtn')}</span>
                      </button>
                    </div>
                  </div>

                  {reasonError && (
                    <p
                      className="text-xs font-medium text-red-400 flex items-center gap-1.5"
                      role="alert"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{reasonError}</span>
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
