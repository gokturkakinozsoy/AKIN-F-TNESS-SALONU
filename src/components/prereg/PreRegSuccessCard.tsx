import React from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GoalId, LevelType } from '../../types/fitness';

const GOAL_LABELS_TR: Record<GoalId, string> = {
  baslangic: 'Spora Yeni Başlıyorum',
  'kilo-verme': 'Yağ Yakımı & Kondisyon',
  'kas-gelistirme': 'Kas Gelişimi & Kuvvet',
  'form-koruma': 'Form Koruma & Zindelik',
};

const GOAL_LABELS_EN: Record<GoalId, string> = {
  baslangic: 'Just Starting Out',
  'kilo-verme': 'Fat Loss & Conditioning',
  'kas-gelistirme': 'Muscle Growth & Strength',
  'form-koruma': 'Stay Fit & Active',
};

interface PreRegSuccessCardProps {
  fullName: string;
  phone: string;
  goal: GoalId;
  level: LevelType;
  scheduledLabel?: string;
  onReset: () => void;
  onGoHome: () => void;
}

export default function PreRegSuccessCard({
  fullName,
  phone,
  goal,
  level,
  scheduledLabel,
  onReset,
  onGoHome,
}: PreRegSuccessCardProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');
  const goalLabel = isEn ? GOAL_LABELS_EN[goal] : GOAL_LABELS_TR[goal];

  return (
    <div className="py-8 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-[#00ff66]/15 text-[#00ff66] flex items-center justify-center mx-auto">
        <Check className="w-6 h-6" />
      </div>
      <h3 className="text-2xl font-bold text-[#e2e8f0]">
        {t('preReg.successTitle', { name: fullName })}
      </h3>
      {scheduledLabel && (
        <div className="inline-block px-4 py-2 rounded-lg bg-[#121416] border border-[#00ff66]/30 text-xs font-semibold text-[#00ff66] tabular-nums">
          {t('preReg.successSlot', { slot: scheduledLabel })}
        </div>
      )}
      <p className="text-[#94a3b8] text-sm sm:text-base max-w-md mx-auto">
        {isEn ? (
          <>
            We will confirm your intro session matched to your{' '}
            <strong className="text-[#e2e8f0]">{goalLabel}</strong> goal and{' '}
            <strong className="text-[#e2e8f0]">
              {t(`common.levels.${level}`, { defaultValue: level })}
            </strong>{' '}
            level via{' '}
            <span className="tabular-nums text-[#e2e8f0]">{phone}</span> (and email if provided).
          </>
        ) : (
          <>
            Seçtiğin <strong className="text-[#e2e8f0]">{goalLabel}</strong> hedefi ve{' '}
            <strong className="text-[#e2e8f0]">
              {t(`common.levels.${level}`, { defaultValue: level })}
            </strong>{' '}
            seviyesine uygun tanıtım seansını onaylamak için{' '}
            <span className="tabular-nums text-[#e2e8f0]">{phone}</span> numaran (ve varsa e-postan) üzerinden bilgilendirme yapacağız.
          </>
        )}
      </p>
      <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onReset}
          className="px-5 py-2.5 text-xs font-semibold bg-[#121416] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer"
        >
          {t('preReg.newRequestBtn')}
        </button>
        <button
          type="button"
          onClick={onGoHome}
          className="px-5 py-2.5 text-xs font-semibold bg-[#00ff66] text-[#121416] rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer"
        >
          {t('common.backHome')}
        </button>
      </div>
    </div>
  );
}
