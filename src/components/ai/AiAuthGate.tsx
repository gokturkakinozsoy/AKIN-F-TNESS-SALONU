import React from 'react';
import { Check, Lock, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface AiAuthGateProps {
  onClose: () => void;
  onGoToLogin?: () => void;
  onGoToRegister?: () => void;
}

export default function AiAuthGate({
  onClose,
  onGoToLogin,
  onGoToRegister,
}: AiAuthGateProps) {
  const { t } = useTranslation();

  return (
    <div className="py-8 px-4 text-center space-y-6 animate-in fade-in duration-200">
      <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00ff66]/10 border border-[#00ff66]/25 flex items-center justify-center text-[#00ff66]">
        <Lock className="w-8 h-8" />
      </div>

      <div className="max-w-md mx-auto space-y-2">
        <h4 className="font-display text-2xl font-bold text-[#e2e8f0]">
          {t('aiModal.gateTitle')}
        </h4>
        <p className="text-sm text-[#94a3b8] leading-relaxed">
          {t('aiModal.gateDesc')}
        </p>
      </div>

      <div className="max-w-md mx-auto p-4 rounded-xl bg-[#121416] border border-white/10 text-left space-y-2.5 text-xs text-[#cbd5e1]">
        <div className="flex items-center gap-2 text-[#00ff66] font-semibold text-xs">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{t('aiModal.gatePerksTitle')}</span>
        </div>
        <div className="flex items-start gap-2">
          <Check className="w-3.5 h-3.5 text-[#00ff66] shrink-0 mt-0.5" />
          <span>{t('aiModal.gatePerk1')}</span>
        </div>
        <div className="flex items-start gap-2">
          <Check className="w-3.5 h-3.5 text-[#00ff66] shrink-0 mt-0.5" />
          <span>{t('aiModal.gatePerk2')}</span>
        </div>
        <div className="flex items-start gap-2">
          <Check className="w-3.5 h-3.5 text-[#00ff66] shrink-0 mt-0.5" />
          <span>{t('aiModal.gatePerk3')}</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 max-w-md mx-auto">
        <button
          type="button"
          onClick={() => {
            onClose();
            if (onGoToLogin) onGoToLogin();
          }}
          className="w-full sm:w-1/2 py-3 px-5 rounded-xl font-semibold text-sm bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#00ff66]/15"
        >
          <LogIn className="w-4 h-4" />
          <span>{t('common.login')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            if (onGoToRegister) onGoToRegister();
          }}
          className="w-full sm:w-1/2 py-3 px-5 rounded-xl font-semibold text-sm bg-white/[0.06] border border-white/10 text-[#e2e8f0] hover:bg-white/[0.1] transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <UserPlus className="w-4 h-4 text-[#00ff66]" />
          <span>{t('aiModal.registerFreeBtn')}</span>
        </button>
      </div>
    </div>
  );
}
