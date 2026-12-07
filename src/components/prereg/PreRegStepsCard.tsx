import React from 'react';
import { useTranslation } from 'react-i18next';

interface PreRegStepsCardProps {
  onGoToMembership?: () => void;
}

export default function PreRegStepsCard({
  onGoToMembership,
}: PreRegStepsCardProps) {
  const { t } = useTranslation();

  return (
    <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
      <p className="text-xs font-medium text-[#00ff66] mb-2">
        {t('preReg.stepsEyebrow')}
      </p>
      <h2 className="font-display text-2xl font-bold text-[#e2e8f0] tracking-wide mb-3">
        {t('preReg.stepsTitle')}
      </h2>
      <p className="text-[#94a3b8] text-sm leading-relaxed mb-6">
        {t('preReg.stepsDesc')}
      </p>

      <div className="space-y-3 text-sm text-[#e2e8f0]/90 pt-4 border-t border-white/[0.08]">
        <p>{t('preReg.step1')}</p>
        <p>{t('preReg.step2')}</p>
        <p>{t('preReg.step3')}</p>
      </div>

      {onGoToMembership && (
        <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-3">
          <p className="text-xs font-medium text-[#00ff66]">
            {t('preReg.joinNowEyebrow')}
          </p>
          <p className="text-xs text-[#94a3b8] leading-relaxed">
            {t('preReg.joinNowDesc')}
          </p>
          <button
            type="button"
            onClick={onGoToMembership}
            className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/35 hover:bg-[#00ff66] hover:text-[#121416] transition-colors cursor-pointer"
          >
            {t('preReg.joinNowBtn')}
          </button>
        </div>
      )}
    </div>
  );
}
