import React, { useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getLocalizedFaqItems } from '../../data/equipmentLocalized';
import { useAuth } from '../../contexts/AuthContext';

export default function FaqSection() {
  const { t, i18n } = useTranslation();
  const { navigateToPreRegister } = useAuth();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const faqItems = getLocalizedFaqItems(i18n.language);

  return (
    <section id="sss" className="relative py-12 lg:py-20">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-medium text-[#00ff66] mb-2">
                {t('faq.eyebrow')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide mb-3">
                {t('faq.title')}
              </h2>
              <p className="text-[#94a3b8] text-sm sm:text-base leading-relaxed">
                {t('faq.subtitle')}
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#181b1e] border border-white/[0.08] space-y-3">
              <h3 className="text-base font-semibold text-[#e2e8f0]">
                {t('faq.ctaTitle')}
              </h3>
              <p className="text-xs sm:text-sm text-[#94a3b8] leading-relaxed">
                {t('faq.ctaDesc')}
              </p>
              <button
                type="button"
                onClick={() => navigateToPreRegister()}
                className="w-full py-2.5 px-4 bg-[#00ff66] text-[#121416] text-xs font-semibold rounded-xl hover:bg-[#10b981] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>{t('faq.ctaButton')}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {faqItems.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="bg-[#181b1e]/90 border border-white/[0.08] rounded-xl overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="text-base font-semibold text-[#e2e8f0]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#00ff66] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-5 pt-2 text-sm sm:text-base text-[#94a3b8] leading-relaxed border-t border-white/[0.06]">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
