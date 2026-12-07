import React from 'react';
import { useTranslation } from 'react-i18next';
import { setAppLanguage } from '../../i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export default function LanguageSwitcher({
  compact = false,
}: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation();
  const currentLang: 'tr' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'tr';

  return (
    <div
      role="group"
      aria-label={t('common.langSwitchLabel')}
      className={`inline-flex items-center rounded-lg bg-[#1a1d20] border border-white/[0.1] p-0.5 shrink-0 ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <button
        type="button"
        onClick={() => setAppLanguage('tr')}
        aria-pressed={currentLang === 'tr'}
        className={`px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          currentLang === 'tr'
            ? 'bg-[#00ff66] text-[#121416]'
            : 'text-[#94a3b8] hover:text-[#e2e8f0]'
        }`}
      >
        TR
      </button>
      <button
        type="button"
        onClick={() => setAppLanguage('en')}
        aria-pressed={currentLang === 'en'}
        className={`px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          currentLang === 'en'
            ? 'bg-[#00ff66] text-[#121416]'
            : 'text-[#94a3b8] hover:text-[#e2e8f0]'
        }`}
      >
        EN
      </button>
    </div>
  );
}
