import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EQUIPMENT_LIST, GOALS, GYM_IMAGES } from '../../data/equipment';
import { useAuth } from '../../contexts/AuthContext';
import { useGymStatus } from '../../contexts/GymStatusContext';
import { getPrefetchHandlers } from '../../utils/routePrefetch';

export default function HeroSection() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { navigateToPreRegister } = useAuth();
  const { openAiPlannerModal } = useGymStatus();

  return (
    <section className="relative pt-12 pb-10 lg:pt-20 lg:pb-14">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#00ff66] tracking-wide mb-3.5">
              {t('hero.eyebrow')}
            </p>

            <h1 className="font-display text-[clamp(2.4rem,4.5vw,3.85rem)] font-bold text-[#e2e8f0] leading-[1.06] tracking-wide mb-5">
              {t('hero.title')}
            </h1>

            <p className="text-base sm:text-lg text-[#94a3b8] leading-relaxed max-w-[60ch] mb-8">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigateToPreRegister()}
                {...getPrefetchHandlers('pre-register')}
                className="px-7 py-3.5 bg-[#00ff66] text-[#121416] font-semibold text-base rounded-xl hover:bg-[#10b981] transition-all duration-150 flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{t('hero.ctaPreRegister')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#alet-rehberi"
                className="px-6 py-3.5 bg-[#1a1d20]/90 text-[#e2e8f0] border border-white/[0.1] font-medium text-base rounded-xl hover:border-[#00ff66]/50 transition-colors whitespace-nowrap shrink-0"
              >
                {t('hero.ctaExploreEquipment')}
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#94a3b8]">
              <span>{t('hero.feature1')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('hero.feature2')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('hero.feature3')}</span>
            </div>
          </div>

          <div className="lg:col-span-5 flex">
            <div className="relative w-full rounded-2xl overflow-hidden border border-white/[0.08] bg-[#1a1d20] flex flex-col justify-end min-h-[340px] lg:h-full">
              <img
                src={GYM_IMAGES.hero}
                alt={t('brand.fullName')}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="relative p-6 mt-auto pt-28 bg-gradient-to-t from-[#121416] via-[#121416]/55 to-transparent">
                <p className="text-xs text-[#00ff66] font-medium mb-1">
                  {t('hero.imageCaptionEyebrow')}
                </p>
                <p className="text-sm text-[#e2e8f0] font-medium leading-relaxed">
                  {t('hero.imageCaptionText')}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/[0.07] grid grid-cols-2 lg:grid-cols-4 gap-6">
          <a
            href="#alet-rehberi"
            className="group flex flex-col gap-1 text-left cursor-pointer"
          >
            <span className="font-display text-2xl font-bold text-[#e2e8f0] group-hover:text-[#00ff66] transition-colors tabular-nums">
              {EQUIPMENT_LIST.length} {t('hero.statStationsSuffix')}
            </span>
            <span className="text-xs text-[#94a3b8]">
              {t('hero.statStationsDesc')}
            </span>
          </a>

          <a
            href="#alet-rehberi"
            className="group flex flex-col gap-1 text-left cursor-pointer"
          >
            <span className="font-display text-2xl font-bold text-[#e2e8f0] group-hover:text-[#00ff66] transition-colors tabular-nums">
              {GOALS.length} {t('hero.statGoalsSuffix')}
            </span>
            <span className="text-xs text-[#94a3b8]">
              {t('hero.statGoalsDesc')}
            </span>
          </a>

          <button
            type="button"
            onClick={openAiPlannerModal}
            {...getPrefetchHandlers('ai-modal')}
            className="group flex flex-col gap-1 text-left cursor-pointer"
          >
            <span className="font-display text-2xl font-bold text-[#00ff66] group-hover:underline flex items-center gap-1.5">
              <span>{t('hero.statAiTitle')}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className="text-xs text-[#94a3b8]">
              {t('hero.statAiDesc')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/kesfet')}
            {...getPrefetchHandlers('explore')}
            className="group flex flex-col gap-1 text-left cursor-pointer"
          >
            <span className="font-display text-2xl font-bold text-[#e2e8f0] group-hover:text-[#00ff66] transition-colors flex items-center gap-1.5">
              <span>{t('hero.statCommunityTitle')}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className="text-xs text-[#94a3b8]">
              {t('hero.statCommunityDesc')}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
