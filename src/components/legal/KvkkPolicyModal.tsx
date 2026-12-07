import React from 'react';
import { CheckCircle2, FileText, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';

interface KvkkPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept?: () => void;
  acceptLabel?: string;
}

export default function KvkkPolicyModal({
  isOpen,
  onClose,
  onAccept,
  acceptLabel,
}: KvkkPolicyModalProps) {
  const { t } = useTranslation();
  const modalRef = useAccessibleModal({ isOpen, onClose });
  const resolvedAcceptLabel = acceptLabel ?? t('kvkk.modalAcceptDefault');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kvkk-modal-title"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-2xl max-h-[88vh] bg-[#1a1d20] border border-white/[0.12] rounded-2xl shadow-2xl flex flex-col overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#121416]/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#00ff66] shrink-0" />
            <h2
              id="kvkk-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-[#e2e8f0] truncate"
            >
              {t('kvkk.modalTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="min-w-[40px] min-h-[40px] rounded-lg bg-white/[0.05] text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
          <div className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] space-y-1.5">
            <p className="text-xs font-semibold text-[#00ff66] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>{t('kvkk.modalBadge')}</span>
            </p>
            <p className="text-xs text-[#94a3b8]">
              {t('kvkk.modalIntro')}
            </p>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#e2e8f0]">
              {t('kvkk.section1Title')}
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-[#94a3b8]">
              <li>
                <strong className="text-[#e2e8f0]">{t('kvkk.catIdentity')}:</strong> {t('kvkk.dataIdentity')}
              </li>
              <li>
                <strong className="text-[#e2e8f0]">{t('kvkk.catPhysical')}:</strong> {t('kvkk.dataPhysical')}
              </li>
              <li>
                <strong className="text-[#e2e8f0]">{t('kvkk.catMembership')}:</strong> {t('kvkk.dataMembership')}
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#e2e8f0]">
              {t('kvkk.section2Title')}
            </h3>
            <p className="text-[#94a3b8]">{t('kvkk.section2P1')}</p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#e2e8f0]">
              {t('kvkk.section3Title')}
            </h3>
            <p className="text-[#94a3b8]">{t('kvkk.actionsSubtitle')}</p>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-white/[0.08] bg-[#121416]/60 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-white/30 transition-colors cursor-pointer"
          >
            {t('common.close')}
          </button>
          {onAccept && (
            <button
              type="button"
              onClick={() => {
                onAccept();
                onClose();
              }}
              className="min-h-[42px] px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{resolvedAcceptLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
