import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { User } from 'firebase/auth';
import { useUserAccount } from '../hooks/useUserAccount';
import type {
  AppView,
  EquipmentItem,
  GoalId,
  LevelType,
  UserRole,
} from '../types/fitness';
import { notifyToast } from '../utils/toast';

export const VIEW_TO_PATH: Record<AppView, string> = {
  main: '/',
  explore: '/kesfet',
  classes: '/ders-programi',
  membership: '/uyelik',
  nutrition: '/beslenme',
  favorites: '/favoriler',
  profile: '/profil',
  'my-workouts': '/antrenmanlarim',
  'share-workout': '/paylas',
  'pre-register': '/on-kayit',
  'trainer-panel': '/antrenor',
  'admin-panel': '/yonetim',
  login: '/giris',
  register: '/kayit',
  'forgot-password': '/sifremi-unuttum',
  kvkk: '/kvkk',
};

export function getAppViewFromPathname(pathname: string): AppView {
  if (pathname.startsWith('/kesfet') || pathname.startsWith('/rutin/')) {
    return 'explore';
  }
  if (pathname.startsWith('/ders-programi')) return 'classes';
  if (pathname.startsWith('/uyelik')) return 'membership';
  if (pathname.startsWith('/beslenme')) return 'nutrition';
  if (pathname.startsWith('/favoriler')) return 'favorites';
  if (pathname.startsWith('/profil')) return 'profile';
  if (pathname.startsWith('/antrenmanlarim')) return 'my-workouts';
  if (pathname.startsWith('/paylas')) return 'share-workout';
  if (pathname.startsWith('/on-kayit')) return 'pre-register';
  if (pathname.startsWith('/antrenor')) return 'trainer-panel';
  if (pathname.startsWith('/yonetim')) return 'admin-panel';
  if (pathname.startsWith('/giris')) return 'login';
  if (pathname.startsWith('/kayit')) return 'register';
  if (pathname.startsWith('/sifremi-unuttum')) return 'forgot-password';
  if (pathname.startsWith('/kvkk')) return 'kvkk';
  return 'main';
}

export type ProtectedAppView =
  | 'favorites'
  | 'profile'
  | 'share-workout'
  | 'my-workouts'
  | 'admin-panel'
  | 'trainer-panel';

export interface AuthContextValue {
  currentUser: User | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  authReady: boolean;
  roleReady: boolean;
  userRole: UserRole;
  userDisplayName: string;
  selectedGoal: GoalId;
  setSelectedGoal: React.Dispatch<React.SetStateAction<GoalId>>;
  selectedLevel: LevelType;
  setSelectedLevel: React.Dispatch<React.SetStateAction<LevelType>>;
  activeEquipment: EquipmentItem;
  setActiveEquipment: React.Dispatch<React.SetStateAction<EquipmentItem>>;
  favoriteIds: string[];
  togglingFavId: string | null;
  profileHeightCm: number;
  profileWeightKg: number;
  profileWeeklyDays: number;
  handleLogout: () => Promise<void>;
  handleSelectGoal: (newGoal: GoalId) => Promise<void>;
  handleToggleFavorite: (item: EquipmentItem) => Promise<void>;
  pendingAdminVerification: boolean;
  refreshAccountAuth: () => Promise<boolean>;
  navigateProtected: (targetView: ProtectedAppView) => void;
  navigateTo: (path: string) => void;
  navigateToPreRegister: (goalOverride?: GoalId) => void;
  showToast: (msg: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const showToast = useCallback((msg: string) => {
    notifyToast.success(msg);
  }, []);

  const account = useUserAccount(
    showToast,
    () => navigate('/giris'),
    () => navigate('/')
  );

  const userDisplayName = useMemo(
    () =>
      account.currentUser?.displayName ||
      account.currentUser?.email?.split('@')[0] ||
      t('common.member'),
    [account.currentUser, t]
  );

  const navigateProtected = useCallback(
    (targetView: ProtectedAppView) => {
      if (!account.currentUser) {
        navigate('/giris');
        return;
      }
      if (targetView === 'admin-panel' && account.userRole !== 'yonetici') {
        navigate('/');
        return;
      }
      if (
        targetView === 'trainer-panel' &&
        account.userRole !== 'antrenor' &&
        account.userRole !== 'yonetici'
      ) {
        navigate('/');
        return;
      }
      navigate(VIEW_TO_PATH[targetView]);
    },
    [account.currentUser, account.userRole, navigate]
  );

  const navigateTo = useCallback(
    (path: string) => {
      navigate(path);
    },
    [navigate]
  );

  const navigateToPreRegister = useCallback(
    (goalOverride?: GoalId) => {
      if (goalOverride) {
        void account.handleSelectGoal(goalOverride);
      }
      navigate('/on-kayit');
    },
    [account.handleSelectGoal, navigate]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      ...account,
      userDisplayName,
      navigateProtected,
      navigateTo,
      navigateToPreRegister,
      showToast,
    }),
    [
      account,
      userDisplayName,
      navigateProtected,
      navigateTo,
      navigateToPreRegister,
      showToast,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
