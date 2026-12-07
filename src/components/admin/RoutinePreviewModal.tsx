import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Dumbbell, X, XCircle } from 'lucide-react';
import type { SharedRoutineDoc } from '../../MyWorkoutsPage';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';

interface RoutinePreviewModalProps {
  routine: SharedRoutineDoc;
  busy: boolean;
  rejectionReason: string;
  rejectionError?: string;
  onChangeRejectionReason: (value: string) => void;
  onClose: () => void;
  onApprove: (routine: SharedRoutineDoc) => void;
  onReject: (routine: SharedRoutineDoc) => void;
}

export default function RoutinePreviewModal({
  routine,
  busy,
  rejectionReason,
  rejectionError,
  onChangeRejectionReason,
  onClose,
  onApprove,
  onReject,
}: RoutinePreviewModalProps) {
  const { t } = useTranslation();
  const modalRef = useAccessibleModal({
    isOpen: true,
    onClose,
    disableClose: busy,
  });

  const translatedCategory = t(`common.categories.${routine.category}`, {
    defaultValue: routine.category,
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-preview-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="bg-[#1a1d20] border border-white/[0.12] rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00ff66] mb-1">
              <Dumbbell className="w-4 h-4" />
              <span>
                {t('admin.routinesMod.previewBadge', {
                  category: translatedCategory,
                })}
              </span>
            </div>
            <h2
              id="admin-preview-title"
              className="text-xl font-bold text-[#e2e8f0]"
            >
              {routine.title}
            </h2>
            <p className="text-xs text-[#94a3b8] mt-1">
              {t('admin.routinesMod.previewMeta', {
                author: routine.authorName,
                duration: routine.durationMin,
                days: routine.targetDays,
              })}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-[#121416] border border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
            aria-label={t('admin.routinesMod.closePreviewAria')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div>
            <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2">
              {t('admin.routinesMod.modalEquipmentsTitle', {
                count: routine.equipments?.length || 0,
              })}
            </h3>
            <div className="flex flex-wrap gap-2">
              {routine.equipments?.map((eq, i) => (
                <span
                  key={i}
                  className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
                >
                  {eq}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2">
              {t('admin.routinesMod.modalStepsTitle', {
                count: routine.steps?.length || 0,
              })}
            </h3>
            <ol className="space-y-2">
              {routine.steps?.map((st, idx) => (
                <li
                  key={idx}
                  className="p-3 rounded-lg bg-[#121416] border border-white/[0.08] text-sm text-[#e2e8f0] flex items-start gap-3"
                >
                  <span className="w-6 h-6 rounded bg-[#00ff66]/15 border border-[#00ff66]/40 text-[#00ff66] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{st}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <label
              htmlFor="preview-reject-reason"
              className="block text-xs font-medium text-[#e2e8f0]"
            >
              {t('admin.routinesMod.modalRejectLabel')}
            </label>
            <input
              id="preview-reject-reason"
              type="text"
              value={rejectionReason}
              onChange={(e) => onChangeRejectionReason(e.target.value)}
              placeholder={t('admin.routinesMod.modalRejectPlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            />
            {rejectionError && (
              <p className="text-xs font-medium text-red-400" role="alert">
                {rejectionError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onApprove(routine)}
                className="px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t('admin.routinesMod.approveBtn')}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => onReject(routine)}
                className="px-4 py-2.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{t('admin.routinesMod.rejectBtn')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
