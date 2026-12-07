import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import KvkkPolicyModal from './legal/KvkkPolicyModal';
import PWAInstallButton from './pwa/PWAInstallButton';
import LanguageSwitcher from './common/LanguageSwitcher';
import { getPrefetchHandlers } from '../utils/routePrefetch';

export default function Footer() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { navigateToPreRegister } = useAuth();
  const [showKvkkModal, setShowKvkkModal] = useState(false);

  return (
    <footer className="bg-[#121416] border-t border-white/[0.07] py-12 text-sm text-[#94a3b8]">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-8 border-b border-white/[0.07]">
          <div className="md:col-span-8 space-y-4">
            <div className="font-display text-2xl font-bold text-[#e2e8f0] tracking-wide">
              {t('brand.name')}
            </div>
            <p className="text-sm text-[#94a3b8] max-w-sm leading-relaxed">
              {t('footer.description')}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <PWAInstallButton variant="footer" />
              <LanguageSwitcher compact />
            </div>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#e2e8f0] mb-3">
              {t('footer.quickMenu')}
            </div>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="#alet-rehberi"
                  className="hover:text-[#00ff66] transition-colors"
                >
                  {t('footer.equipmentGuide')}
                </a>
              </li>
              <li>
                <a
                  href="#yol-haritasi"
                  className="hover:text-[#00ff66] transition-colors"
                >
                  {t('footer.salonExperience')}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/kesfet')}
                  {...getPrefetchHandlers('explore')}
                  className="hover:text-[#00ff66] transition-colors cursor-pointer"
                >
                  {t('footer.exploreRoutines')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/ders-programi')}
                  {...getPrefetchHandlers('classes')}
                  className="hover:text-[#00ff66] transition-colors cursor-pointer"
                >
                  {t('footer.classes')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/uyelik')}
                  {...getPrefetchHandlers('membership')}
                  className="hover:text-[#00ff66] transition-colors cursor-pointer"
                >
                  {t('footer.membershipQr')}
                </button>
              </li>
              <li>
                <a
                  href="#sss"
                  className="hover:text-[#00ff66] transition-colors"
                >
                  {t('footer.faq')}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateToPreRegister()}
                  {...getPrefetchHandlers('pre-register')}
                  className="hover:text-[#00ff66] transition-colors cursor-pointer"
                >
                  {t('footer.preRegister')}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>{t('footer.copyright')}</p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/kvkk')}
              {...getPrefetchHandlers('kvkk')}
              className="text-[#00ff66] hover:underline underline-offset-4 cursor-pointer transition-colors font-medium"
            >
              {t('footer.kvkkPage')}
            </button>
            <button
              type="button"
              onClick={() => setShowKvkkModal(true)}
              className="text-[#94a3b8] hover:text-[#00ff66] underline underline-offset-4 cursor-pointer transition-colors"
            >
              {t('footer.kvkkSummary')}
            </button>
          </div>
        </div>
      </div>

      <KvkkPolicyModal
        isOpen={showKvkkModal}
        onClose={() => setShowKvkkModal(false)}
      />
    </footer>
  );
}
