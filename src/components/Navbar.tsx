import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Dumbbell,
  Heart,
  LogOut,
  Menu,
  Plus,
  QrCode,
  Salad,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserCheck,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  getAppViewFromPathname,
  useAuth,
  VIEW_TO_PATH,
} from '../contexts/AuthContext';
import { useGymStatus } from '../contexts/GymStatusContext';
import type { NotificationActionView } from '../types/fitness';
import NotificationBell from './NotificationBell';
import LanguageSwitcher from './common/LanguageSwitcher';
import PWAInstallButton from './pwa/PWAInstallButton';
import { getPrefetchHandlers } from '../utils/routePrefetch';

export default function Navbar() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const currentView = getAppViewFromPathname(location.pathname);

  const {
    currentUser,
    userRole,
    userDisplayName,
    favoriteIds,
    handleLogout,
    navigateProtected,
  } = useAuth();

  const {
    notificationData,
    pushData,
    openShareWorkout,
    openAiPlannerModal,
  } = useGymStatus();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setIsUserMenuOpen(false);
      }
      if (headerRef.current && !headerRef.current.contains(target)) {
        setIsMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const closeMenus = () => {
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);
  };

  const handleNavigateFromNotification = (view: NotificationActionView) => {
    if (view === 'explore' || view === 'membership' || view === 'classes') {
      navigate(VIEW_TO_PATH[view]);
      return;
    }
    navigateProtected(view);
  };

  const desktopLinkClass = (active: boolean) =>
    `transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
      active
        ? 'text-[#00ff66] font-semibold'
        : 'text-[#cbd5e1] hover:text-[#00ff66]'
    }`;

  const mobileLinkClass = (active: boolean) =>
    `w-full min-h-[44px] px-3.5 py-2 rounded-lg text-left text-sm font-medium transition-colors cursor-pointer flex items-center justify-between ${
      active
        ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
        : 'text-[#e2e8f0] hover:bg-white/[0.05]'
    }`;

  const favoriteCount = favoriteIds.length;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#121416]/95 backdrop-blur-md border-b border-white/[0.08]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 lg:gap-8">
        <NavLink
          to="/"
          onClick={closeMenus}
          className="font-display text-base sm:text-lg font-bold tracking-wide text-[#e2e8f0] hover:text-[#00ff66] transition-colors whitespace-nowrap shrink-0"
        >
          {t('brand.name')}
        </NavLink>

        <nav className="hidden md:flex items-center gap-5 lg:gap-7 text-[13px] font-medium text-[#94a3b8]">
          <NavLink
            to="/"
            end
            onClick={closeMenus}
            className={({ isActive }) => desktopLinkClass(isActive)}
          >
            {t('nav.home')}
          </NavLink>
          <NavLink
            to="/kesfet"
            onClick={closeMenus}
            {...getPrefetchHandlers('explore')}
            className={() => desktopLinkClass(currentView === 'explore')}
          >
            {t('nav.explore')}
          </NavLink>
          <NavLink
            to="/ders-programi"
            onClick={closeMenus}
            {...getPrefetchHandlers('classes')}
            className={({ isActive }) => desktopLinkClass(isActive)}
          >
            {t('nav.classes')}
          </NavLink>
          <NavLink
            to="/uyelik"
            onClick={closeMenus}
            {...getPrefetchHandlers('membership')}
            className={({ isActive }) => desktopLinkClass(isActive)}
          >
            {t('nav.membershipQr')}
          </NavLink>
          <NavLink
            to="/beslenme"
            onClick={closeMenus}
            {...getPrefetchHandlers('nutrition')}
            className={({ isActive }) => desktopLinkClass(isActive)}
          >
            {t('nav.nutrition')}
          </NavLink>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {!currentUser ? (
            <button
              type="button"
              onClick={() => {
                closeMenus();
                navigate('/giris');
              }}
              {...getPrefetchHandlers('login')}
              className="min-h-[36px] px-4 py-1.5 text-xs font-semibold text-[#121416] bg-[#00ff66] rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('nav.login')}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <NotificationBell
                notifications={notificationData.notifications}
                unreadCount={notificationData.unreadCount}
                loading={notificationData.loading}
                busyId={notificationData.busyId}
                onMarkAsRead={notificationData.markAsRead}
                onMarkAllAsRead={notificationData.markAllAsRead}
                onDelete={notificationData.removeNotification}
                onNavigateView={(view) => {
                  closeMenus();
                  handleNavigateFromNotification(view);
                }}
                pushData={pushData}
              />

              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsUserMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={isUserMenuOpen}
                  className={`min-h-[36px] flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                    isUserMenuOpen ||
                    currentView === 'my-workouts' ||
                    currentView === 'nutrition' ||
                    currentView === 'favorites' ||
                    currentView === 'profile' ||
                    currentView === 'admin-panel' ||
                    currentView === 'trainer-panel'
                      ? 'bg-[#1a1d20] border-[#00ff66]/40 text-[#e2e8f0]'
                      : 'bg-[#1a1d20]/80 border-white/10 text-[#e2e8f0] hover:border-white/20'
                  }`}
                >
                  <span className="w-7 h-7 rounded-md bg-[#00ff66]/15 border border-[#00ff66]/30 text-[#00ff66] font-display font-bold text-xs flex items-center justify-center uppercase shrink-0">
                    {userDisplayName.charAt(0)}
                  </span>
                  <span className="hidden sm:inline text-xs sm:text-sm font-semibold max-w-[130px] truncate">
                    {userDisplayName}
                  </span>
                  {userRole === 'yonetici' && (
                    <ShieldCheck
                      aria-label={t('nav.roleAdmin')}
                      className="w-3.5 h-3.5 text-[#00ff66] shrink-0"
                    />
                  )}
                  {userRole === 'antrenor' && (
                    <UserCheck
                      aria-label={t('nav.roleTrainer')}
                      className="w-3.5 h-3.5 text-cyan-400 shrink-0"
                    />
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-[#94a3b8] transition-transform duration-200 ${
                      isUserMenuOpen ? 'rotate-180 text-[#00ff66]' : ''
                    }`}
                  />
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-[#1a1d20] border border-white/10 rounded-xl shadow-2xl py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-white/[0.08]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#e2e8f0] truncate">
                          {userDisplayName}
                        </p>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            userRole === 'yonetici'
                              ? 'text-[#00ff66]'
                              : userRole === 'antrenor'
                                ? 'text-cyan-300'
                                : 'text-[#94a3b8]'
                          }`}
                        >
                          {userRole === 'yonetici'
                            ? t('nav.roleAdmin')
                            : userRole === 'antrenor'
                              ? t('nav.roleTrainer')
                              : t('nav.roleMember')}
                        </span>
                      </div>
                      {currentUser.email && (
                        <p className="text-xs text-[#94a3b8] truncate mt-0.5">
                          {currentUser.email}
                        </p>
                      )}
                    </div>

                    <div className="py-1.5">
                      {userRole === 'yonetici' && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            navigateProtected('admin-panel');
                          }}
                          {...getPrefetchHandlers('admin-panel')}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            currentView === 'admin-panel'
                              ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                              : 'text-[#00ff66] hover:bg-white/[0.05]'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>{t('nav.adminPanel')}</span>
                        </button>
                      )}

                      {(userRole === 'antrenor' || userRole === 'yonetici') && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            navigateProtected('trainer-panel');
                          }}
                          {...getPrefetchHandlers('trainer-panel')}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            currentView === 'trainer-panel'
                              ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                              : 'text-cyan-300 hover:bg-white/[0.05]'
                          }`}
                        >
                          <UserCheck className="w-4 h-4 shrink-0" />
                          <span>{t('nav.trainerPanel')}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          openAiPlannerModal();
                        }}
                        {...getPrefetchHandlers('ai-modal')}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-[#00ff66] hover:bg-white/[0.05] transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>{t('nav.aiAssistant')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          navigate('/uyelik');
                        }}
                        {...getPrefetchHandlers('membership')}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          currentView === 'membership'
                            ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                            : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                        }`}
                      >
                        <QrCode className="w-4 h-4 shrink-0 text-[#00ff66]" />
                        <span>{t('nav.myMembershipQr')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          navigateProtected('my-workouts');
                        }}
                        {...getPrefetchHandlers('my-workouts')}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          currentView === 'my-workouts'
                            ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                            : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                        }`}
                      >
                        <Dumbbell className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                        <span>{t('nav.myWorkouts')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          navigate('/beslenme');
                        }}
                        {...getPrefetchHandlers('nutrition')}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          currentView === 'nutrition'
                            ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                            : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                        }`}
                      >
                        <Salad className="w-4 h-4 shrink-0 text-[#00ff66]" />
                        <span>{t('nav.nutritionCalories')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          openShareWorkout();
                        }}
                        {...getPrefetchHandlers('share-workout')}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          currentView === 'share-workout'
                            ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                            : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                        }`}
                      >
                        <Plus className="w-4 h-4 shrink-0 text-[#00ff66]" />
                        <span>{t('nav.shareWorkout')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          navigateProtected('favorites');
                        }}
                        {...getPrefetchHandlers('favorites')}
                        className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          currentView === 'favorites'
                            ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                            : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Heart className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                          <span>{t('nav.myFavorites')}</span>
                        </span>
                        {favoriteCount > 0 && (
                          <span className="text-xs font-semibold text-[#94a3b8] tabular-nums">
                            {favoriteCount}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          navigateProtected('profile');
                        }}
                        {...getPrefetchHandlers('profile')}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          currentView === 'profile'
                            ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                            : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                        }`}
                      >
                        <UserIcon className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                        <span>{t('nav.myProfile')}</span>
                      </button>
                    </div>

                    <div className="px-4 py-2 border-t border-white/[0.08] flex items-center justify-between gap-2">
                      <span className="text-xs text-[#94a3b8]">
                        {t('common.langSwitchLabel')}
                      </span>
                      <LanguageSwitcher compact />
                    </div>

                    <div className="border-t border-white/[0.08] pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          void handleLogout();
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>{t('nav.logout')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setIsUserMenuOpen(false);
              setIsMobileMenuOpen((prev) => !prev);
            }}
            aria-expanded={isMobileMenuOpen}
            aria-label={isMobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            className="md:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-white/[0.1] bg-[#1a1d20]/80 text-[#e2e8f0] hover:border-[#00ff66]/50 transition-colors cursor-pointer shrink-0"
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5 text-[#00ff66]" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <nav
          aria-label={t('nav.mobileMenu')}
          className="md:hidden border-t border-white/[0.08] bg-[#121416] px-4 py-3 space-y-1.5 shadow-2xl"
        >
          <NavLink
            to="/"
            end
            onClick={closeMenus}
            className={({ isActive }) => mobileLinkClass(isActive)}
          >
            <span>{t('nav.home')}</span>
          </NavLink>

          <NavLink
            to="/kesfet"
            onClick={closeMenus}
            {...getPrefetchHandlers('explore')}
            className={() => mobileLinkClass(currentView === 'explore')}
          >
            <span>{t('nav.explore')}</span>
          </NavLink>

          <NavLink
            to="/ders-programi"
            onClick={closeMenus}
            {...getPrefetchHandlers('classes')}
            className={({ isActive }) => mobileLinkClass(isActive)}
          >
            <span>{t('nav.classes')}</span>
          </NavLink>

          <NavLink
            to="/uyelik"
            onClick={closeMenus}
            {...getPrefetchHandlers('membership')}
            className={({ isActive }) => mobileLinkClass(isActive)}
          >
            <span>{t('nav.membershipQr')}</span>
          </NavLink>

          <NavLink
            to="/beslenme"
            onClick={closeMenus}
            {...getPrefetchHandlers('nutrition')}
            className={({ isActive }) => mobileLinkClass(isActive)}
          >
            <span>{t('nav.nutrition')}</span>
          </NavLink>

          <button
            type="button"
            onClick={() => {
              closeMenus();
              openAiPlannerModal();
            }}
            {...getPrefetchHandlers('ai-modal')}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg text-left text-sm font-semibold bg-[#00ff66]/10 text-[#00ff66] border border-[#00ff66]/30 hover:bg-[#00ff66] hover:text-[#121416] transition-colors cursor-pointer flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t('nav.aiPlanShort')}</span>
          </button>

          <PWAInstallButton variant="mobile-menu" />

          <div className="pt-2 mt-2 border-t border-white/[0.08] flex items-center justify-between px-1">
            <span className="text-xs text-[#94a3b8]">
              {t('common.langSwitchLabel')}
            </span>
            <LanguageSwitcher compact />
          </div>

          {currentView === 'main' && (
            <div className="pt-2 mt-2 border-t border-white/[0.08] grid grid-cols-3 gap-1.5">
              <a
                href="#alet-rehberi"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-2 flex items-center justify-center text-center text-xs font-medium text-[#94a3b8] hover:text-[#00ff66] rounded-lg hover:bg-white/[0.04]"
              >
                {t('nav.equipmentGuide')}
              </a>
              <a
                href="#yol-haritasi"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-2 flex items-center justify-center text-center text-xs font-medium text-[#94a3b8] hover:text-[#00ff66] rounded-lg hover:bg-white/[0.04]"
              >
                {t('nav.salonExperience')}
              </a>
              <a
                href="#sss"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-2 flex items-center justify-center text-center text-xs font-medium text-[#94a3b8] hover:text-[#00ff66] rounded-lg hover:bg-white/[0.04]"
              >
                {t('nav.faq')}
              </a>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
