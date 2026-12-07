import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth } from './firebase';
import {
  AuthProvider,
  getAppViewFromPathname,
  useAuth,
} from './contexts/AuthContext';
import {
  GymStatusProvider,
  useGymStatus,
} from './contexts/GymStatusContext';
import MembershipReminderBanner from './components/membership/MembershipReminderBanner';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import Footer from './components/Footer';
import NetworkStatusBanner from './components/common/NetworkStatusBanner';
import AdminVerificationBanner from './components/common/AdminVerificationBanner';
import RouteSeoManager from './components/common/RouteSeoManager';
import { routeLoaders } from './utils/routePrefetch';
import HeroSection from './components/landing/HeroSection';
import EquipmentGuideSection from './components/landing/EquipmentGuideSection';
import SalonExperienceSection from './components/landing/SalonExperienceSection';
import FaqSection from './components/landing/FaqSection';

const LoginPage = lazy(routeLoaders.login);
const RegisterPage = lazy(routeLoaders.register);
const ForgotPasswordPage = lazy(routeLoaders['forgot-password']);
const FavoritesPage = lazy(routeLoaders.favorites);
const ProfilePage = lazy(routeLoaders.profile);
const ShareWorkoutPage = lazy(routeLoaders['share-workout']);
const MyWorkoutsPage = lazy(routeLoaders['my-workouts']);
const NutritionPage = lazy(routeLoaders.nutrition);
const ExplorePage = lazy(routeLoaders.explore);
const PreRegistrationPage = lazy(routeLoaders['pre-register']);
const AdminPanelPage = lazy(routeLoaders['admin-panel']);
const TrainerPanelPage = lazy(routeLoaders['trainer-panel']);
const MembershipPage = lazy(routeLoaders.membership);
const ClassesPage = lazy(routeLoaders.classes);
const KvkkPage = lazy(routeLoaders.kvkk);
const AiRoutineGeneratorModal = lazy(routeLoaders['ai-modal']);

function RouteLoadingFallback() {
  const { t } = useTranslation();
  return (
    <div className="flex-1 min-h-[55vh] flex items-center justify-center bg-[#121416] px-6 py-16">
      <div className="flex items-center gap-3 text-sm text-[#94a3b8]">
        <span className="w-4 h-4 rounded-full border-2 border-[#00ff66] border-t-transparent animate-spin" />
        <span>{t('common.loadingPage')}</span>
      </div>
    </div>
  );
}

function AppShell() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const currentView = useMemo(
    () => getAppViewFromPathname(location.pathname),
    [location.pathname]
  );

  const { currentUser, setCurrentUser, authReady, roleReady, userRole } =
    useAuth();
  const { membershipData, isAiModalOpen } = useGymStatus();

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [dismissedReminder, setDismissedReminder] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 450);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (
    currentView === 'login' ||
    currentView === 'register' ||
    currentView === 'forgot-password'
  ) {
    return (
      <>
        <RouteSeoManager />
        <NetworkStatusBanner />
        <Suspense fallback={<RouteLoadingFallback />}>
          {currentView === 'login' ? (
            <LoginPage
              onSuccess={() => navigate('/')}
              onGoToRegister={() => navigate('/kayit')}
              onForgotPassword={() => navigate('/sifremi-unuttum')}
              onGoHome={() => navigate('/')}
            />
          ) : currentView === 'forgot-password' ? (
            <ForgotPasswordPage onBackToLogin={() => navigate('/giris')} />
          ) : (
            <RegisterPage
              onSuccess={() => {
                setCurrentUser(auth.currentUser);
                navigate('/');
              }}
              onGoToLogin={() => navigate('/giris')}
              onGoToKvkk={() => navigate('/kvkk')}
              onGoHome={() => navigate('/')}
            />
          )}
        </Suspense>
      </>
    );
  }

  const requireAuth = (element: React.ReactNode) => {
    if (!authReady) return <RouteLoadingFallback />;
    if (!currentUser) return <Navigate to="/giris" replace />;
    return element;
  };

  const requireRole = (
    allowedRoles: Array<'antrenor' | 'yonetici'>,
    element: React.ReactNode
  ) => {
    if (!authReady || (currentUser && !roleReady)) {
      return <RouteLoadingFallback />;
    }
    if (!currentUser) return <Navigate to="/giris" replace />;
    if (!allowedRoles.includes(userRole as 'antrenor' | 'yonetici')) {
      return <Navigate to="/" replace />;
    }
    return element;
  };

  return (
    <div className="min-h-screen bg-[#121416] text-[#e2e8f0] flex flex-col pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <RouteSeoManager />
      <a href="#main-content" className="skip-to-content">
        {t('common.skipToContent')}
      </a>
      <Navbar />
      <NetworkStatusBanner />
      <AdminVerificationBanner />

      {currentUser &&
        membershipData.expiryReminder &&
        !dismissedReminder &&
        currentView !== 'membership' && (
          <MembershipReminderBanner
            reminder={membershipData.expiryReminder}
            onRenewClick={() => navigate('/uyelik')}
            onDismiss={() => setDismissedReminder(true)}
          />
        )}

      <div id="main-content" className="flex-1 flex flex-col" tabIndex={-1}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route
              path="/"
              element={
                <main className="flex-1 relative overflow-hidden bg-[#121416]">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[760px]"
                    style={{
                      background:
                        'radial-gradient(ellipse 75% 55% at 72% 18%, rgba(0, 255, 102, 0.08), transparent 70%), radial-gradient(ellipse 60% 45% at 15% 40%, rgba(16, 185, 129, 0.05), transparent 70%)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[42%] h-[900px]"
                    style={{
                      background:
                        'radial-gradient(ellipse 65% 50% at 25% 50%, rgba(0, 255, 102, 0.045), transparent 75%), radial-gradient(ellipse 55% 45% at 85% 35%, rgba(255, 255, 255, 0.025), transparent 70%)',
                    }}
                  />

                  <HeroSection />
                  <EquipmentGuideSection />
                  <SalonExperienceSection />
                  <FaqSection />
                </main>
              }
            />

            <Route path="/kesfet" element={<ExplorePage />} />
            <Route path="/rutin/:id" element={<ExplorePage />} />
            <Route path="/ders-programi" element={<ClassesPage />} />
            <Route path="/uyelik" element={<MembershipPage />} />
            <Route path="/on-kayit" element={<PreRegistrationPage />} />
            <Route path="/beslenme" element={<NutritionPage />} />
            <Route path="/kvkk" element={<KvkkPage />} />

            <Route
              path="/antrenmanlarim"
              element={requireAuth(<MyWorkoutsPage />)}
            />
            <Route path="/paylas" element={requireAuth(<ShareWorkoutPage />)} />
            <Route path="/favoriler" element={requireAuth(<FavoritesPage />)} />
            <Route path="/profil" element={requireAuth(<ProfilePage />)} />

            <Route
              path="/antrenor"
              element={requireRole(
                ['antrenor', 'yonetici'],
                <TrainerPanelPage />
              )}
            />
            <Route
              path="/yonetim"
              element={requireRole(['yonetici'], <AdminPanelPage />)}
            />

            <Route path="/yonetici" element={<Navigate to="/yonetim" replace />} />
            <Route
              path="/yonetici-paneli"
              element={<Navigate to="/yonetim" replace />}
            />
            <Route path="/admin" element={<Navigate to="/yonetim" replace />} />
            <Route
              path="/antrenor-paneli"
              element={<Navigate to="/antrenor" replace />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </div>

      <Footer />
      <MobileBottomNav />

      {isAiModalOpen && (
        <Suspense fallback={null}>
          <AiRoutineGeneratorModal />
        </Suspense>
      )}

      {currentView === 'main' && showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={t('common.scrollTop')}
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 p-3 rounded-full bg-[#1a1d20]/90 border border-white/20 text-[#00ff66] shadow-2xl backdrop-blur hover:bg-[#00ff66] hover:text-[#121416] transition-all cursor-pointer animate-in fade-in"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <GymStatusProvider>
        <AppShell />
      </GymStatusProvider>
    </AuthProvider>
  );
}
