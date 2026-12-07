import React from 'react';
import { Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SharedRoutineDoc } from '../../types/fitness';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';

interface DeleteRoutineModalProps {
  routine: SharedRoutineDoc;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteRoutineModal({
  routine,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteRoutineModalProps) {
  const { t } = useTranslation();
  const modalRef = useAccessibleModal({
    isOpen: true,
    onClose: onCancel,
    disableClose: isDeleting,
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !isDeleting && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-routine-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="bg-[#1a1d20] border border-white/[0.12] rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="delete-routine-title"
                className="text-base font-bold text-[#e2e8f0]"
              >
                {t('workouts.deleteModal.title')}
              </h3>
              <p className="text-xs text-[#94a3b8] mt-0.5">{routine.title}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="p-1.5 text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#e2e8f0] leading-relaxed">
          {t('workouts.deleteModal.confirmText')}
        </p>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-white/25 transition-colors cursor-pointer disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="px-5 py-2.5 rounded-lg bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {isDeleting ? t('workouts.deleteModal.deleting') : t('common.delete')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
