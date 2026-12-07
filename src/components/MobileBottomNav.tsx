import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Calendar, Compass, Dumbbell, Home, QrCode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getAppViewFromPathname, useAuth } from '../contexts/AuthContext';
import {
  getPrefetchHandlers,
  type PrefetchTarget,
} from '../utils/routePrefetch';

export default function MobileBottomNav() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { navigateProtected } = useAuth();
  const currentView = getAppViewFromPathname(location.pathname);

  const tabs: ReadonlyArray<{
    id: string;
    label: string;
    ariaLabel: string;
    icon: typeof Home;
    isActive: boolean;
    prefetchTarget?: PrefetchTarget;
    onSelect: () => void;
  }> = [
    {
      id: 'home',
      label: t('nav.tabHome'),
      ariaLabel: t('nav.home'),
      icon: Home,
      isActive: currentView === 'main',
      onSelect: () => navigate('/'),
    },
    {
      id: 'explore',
      label: t('nav.tabExplore'),
      ariaLabel: t('nav.explore'),
      icon: Compass,
      isActive: currentView === 'explore',
      prefetchTarget: 'explore',
      onSelect: () => navigate('/kesfet'),
    },
    {
      id: 'my-workouts',
      label: t('nav.tabWorkouts'),
      ariaLabel: t('nav.myWorkouts'),
      icon: Dumbbell,
      isActive: currentView === 'my-workouts',
      prefetchTarget: 'my-workouts',
      onSelect: () => navigateProtected('my-workouts'),
    },
    {
      id: 'classes',
      label: t('nav.tabClasses'),
      ariaLabel: t('nav.classes'),
      icon: Calendar,
      isActive: currentView === 'classes',
      prefetchTarget: 'classes',
      onSelect: () => navigate('/ders-programi'),
    },
    {
      id: 'membership',
      label: t('nav.tabMembershipQr'),
      ariaLabel: t('nav.membershipQr'),
      icon: QrCode,
      isActive: currentView === 'membership',
      prefetchTarget: 'membership',
      onSelect: () => navigate('/uyelik'),
    },
  ];

  return (
    <nav
      aria-label={t('nav.bottomNavAria')}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#121416]/95 backdrop-blur-md border-t border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-stretch justify-around h-[58px] max-w-lg mx-auto px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const prefetchProps = tab.prefetchTarget
            ? getPrefetchHandlers(tab.prefetchTarget)
            : {};
          return (
            <button
              key={tab.id}
              type="button"
              {...prefetchProps}
              onClick={() => {
                if (tab.isActive) {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                  tab.onSelect();
                }
              }}
              aria-current={tab.isActive ? 'page' : undefined}
              aria-label={tab.ariaLabel}
              className={`relative min-h-[48px] min-w-[48px] flex flex-col items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg transition-colors duration-150 cursor-pointer select-none ${
                tab.isActive
                  ? 'text-[#00ff66]'
                  : 'text-[#94a3b8] hover:text-[#e2e8f0] active:text-[#00ff66]'
              }`}
            >
              {tab.isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-2 right-2 h-[2px] rounded-b-full bg-[#00ff66]"
                />
              )}
              <Icon
                className="w-5 h-5 shrink-0"
                strokeWidth={tab.isActive ? 2.25 : 1.85}
              />
              <span
                className={`text-[10px] leading-none tracking-tight whitespace-nowrap ${
                  tab.isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
