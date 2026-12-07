import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GYM_IMAGES } from '../../data/equipment';
import { getLocalizedAudienceProfiles } from '../../data/equipmentLocalized';
import { useAuth } from '../../contexts/AuthContext';
import { useGymStatus } from '../../contexts/GymStatusContext';
import OccupancyGaugeCard from '../gym/OccupancyGaugeCard';
import { getPrefetchHandlers } from '../../utils/routePrefetch';

export default function SalonExperienceSection() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { handleSelectGoal, navigateToPreRegister } = useAuth();
  const { occupancy, openAiPlannerModal } = useGymStatus();
  const [activeAudienceTab, setActiveAudienceTab] = useState<
    'baslangic' | 'hedef' | 'planli'
  >('baslangic');

  const localizedProfiles = getLocalizedAudienceProfiles(i18n.language);
  const currentProfile =
    localizedProfiles.find((p) => p.id === activeAudienceTab) ||
    localizedProfiles[0];

  return (
    <section id="yol-haritasi" className="relative py-12 lg:py-16">
      <div id="hakkinda" className="max-w-[1200px] mx-auto px-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#181b1e] p-7 sm:p-9 flex flex-col justify-between min-h-[300px]">
            <img
              src={GYM_IMAGES.strength}
              alt={t('experience.strengthImageAlt')}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-20"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#121416]/95 via-[#121416]/85 to-[#181b1e]/90" />

            <div className="relative z-10 max-w-2xl">
              <p className="text-xs font-medium text-[#00ff66] mb-2.5">
                {t('experience.eyebrow')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide mb-4">
                {t('experience.title')}
              </h2>
              <p className="text-sm sm:text-base text-[#94a3b8] leading-relaxed">
                {t('experience.subtitle')}
              </p>
            </div>

            <div className="relative z-10 mt-8 pt-6 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-[#e2e8f0] font-semibold block mb-0.5">
                  {t('experience.pillar1Title')}
                </span>
                <span className="text-[#94a3b8]">
                  {t('experience.pillar1Desc')}
                </span>
              </div>
              <div>
                <span className="text-[#e2e8f0] font-semibold block mb-0.5">
                  {t('experience.pillar2Title')}
                </span>
                <span className="text-[#94a3b8]">
                  {t('experience.pillar2Desc')}
                </span>
              </div>
              <div>
                <span className="text-[#e2e8f0] font-semibold block mb-0.5">
                  {t('experience.pillar3Title')}
                </span>
                <span className="text-[#94a3b8]">
                  {t('experience.pillar3Desc')}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#00ff66]/30 bg-[#181b1e] p-7 sm:p-8 flex flex-col justify-between">
            <img
              src={GYM_IMAGES.cardio}
              alt={t('experience.cardioImageAlt')}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-15"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#121416]/85 via-[#181b1e]/90 to-[#121416]/95" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-[#00ff66]">
                  {t('experience.aiEyebrow')}
                </span>
                <Sparkles className="w-5 h-5 text-[#00ff66]" />
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#e2e8f0] tracking-wide mb-3">
                {t('experience.aiTitle')}
              </h3>
              <p className="text-sm text-[#94a3b8] leading-relaxed">
                {t('experience.aiDesc')}
              </p>
            </div>

            <div className="relative z-10 mt-8 pt-5 border-t border-white/[0.08] flex flex-col gap-3">
              <button
                type="button"
                onClick={openAiPlannerModal}
                {...getPrefetchHandlers('ai-modal')}
                className="w-full py-3 px-4 text-sm font-semibold rounded-xl bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{t('experience.createPlanBtn')}</span>
              </button>
              <span className="text-xs text-[#94a3b8] text-center">
                {t('experience.dailyQuotaNote')}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#181b1e]/85 border border-white/[0.08] p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-white/[0.08]">
            <div>
              <p className="text-xs font-medium text-[#00ff66] mb-1.5">
                {t('experience.adaptsTitle')}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#e2e8f0] tracking-wide">
                {currentProfile.headline}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#121416] border border-white/[0.06]">
              {localizedProfiles.map((profile) => {
                const isSelected = activeAudienceTab === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => setActiveAudienceTab(profile.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#00ff66] text-[#121416]'
                        : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                    }`}
                  >
                    {profile.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-sm text-[#94a3b8] mt-5 max-w-2xl leading-relaxed">
            {currentProfile.summary}
          </p>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {currentProfile.steps.map((step) => (
              <div
                key={step.num}
                className="pt-4 border-t border-white/[0.08] flex flex-col gap-1.5"
              >
                <span className="font-display text-xl font-bold text-[#00ff66] tabular-nums">
                  {step.num}. {step.title}
                </span>
                <p className="text-sm text-[#94a3b8] leading-relaxed">
                  {step.text}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-[#94a3b8]">
              {t('experience.freeDiscoveryNote')}
            </span>
            <button
              type="button"
              {...(currentProfile.id === 'planli'
                ? getPrefetchHandlers('pre-register')
                : {})}
              onClick={() => {
                if (currentProfile.id === 'planli') {
                  navigateToPreRegister();
                } else {
                  void handleSelectGoal(currentProfile.targetGoal);
                  document
                    .getElementById('alet-rehberi')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="text-xs font-semibold text-[#00ff66] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{currentProfile.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <OccupancyGaugeCard
          occupancy={occupancy}
          variant="compact"
          onOpenClasses={() => navigate('/ders-programi')}
        />
      </div>
    </section>
  );
}
