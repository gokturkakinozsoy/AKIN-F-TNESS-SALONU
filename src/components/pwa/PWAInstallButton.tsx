import React from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';

interface PWAInstallButtonProps {
  variant?: 'footer' | 'mobile-menu';
}

export default function PWAInstallButton({
  variant = 'footer',
}: PWAInstallButtonProps) {
  const { t } = useTranslation();
  const {
    canInstall,
    showIosModal,
    setShowIosModal,
    triggerInstall,
  } = usePWAInstall();

  const iosModalRef = useAccessibleModal({
    isOpen: showIosModal,
    onClose: () => setShowIosModal(false),
  });

  if (!canInstall) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => void triggerInstall()}
        className={
          variant === 'mobile-menu'
            ? 'w-full min-h-[44px] px-3.5 py-2 rounded-lg text-left text-sm font-semibold bg-white/[0.05] text-[#e2e8f0] border border-white/[0.12] hover:border-[#00ff66]/50 hover:text-[#00ff66] transition-colors cursor-pointer flex items-center gap-2'
            : 'min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/35 text-[#00ff66] hover:bg-[#00ff66] hover:text-[#121416] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{t('pwa.installApp')}</span>
      </button>

      {showIosModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIosModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            ref={iosModalRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#1a1d20] border border-white/[0.12] rounded-2xl p-6 space-y-4 shadow-2xl focus:outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#00ff66]/15 border border-[#00ff66]/30 flex items-center justify-center text-[#00ff66] shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h2
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-[#e2e8f0]"
                >
                  {t('pwa.iosTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowIosModal(false)}
                aria-label={t('common.close')}
                className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#94a3b8] leading-relaxed">
              {t('pwa.iosIntro')}
            </p>

            <ol className="space-y-2.5 text-xs sm:text-sm text-[#e2e8f0]">
              <li className="p-3 rounded-xl bg-[#121416] border border-white/[0.08] flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-[#00ff66]/15 text-[#00ff66] text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="inline-flex items-center gap-1.5 flex-wrap">
                  <span>{t('pwa.iosStep1')}</span>
                  <Share className="w-4 h-4 text-[#00ff66]" />
                </span>
              </li>
              <li className="p-3 rounded-xl bg-[#121416] border border-white/[0.08] flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-[#00ff66]/15 text-[#00ff66] text-xs font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>{t('pwa.iosStep2')}</span>
              </li>
            </ol>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowIosModal(false)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer"
              >
                {t('common.understood')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
