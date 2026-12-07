export const routeLoaders = {
  login: () => import('../LoginPage'),
  register: () => import('../RegisterPage'),
  'forgot-password': () => import('../ForgotPasswordPage'),
  favorites: () => import('../FavoritesPage'),
  profile: () => import('../ProfilePage'),
  'share-workout': () => import('../ShareWorkoutPage'),
  'my-workouts': () => import('../MyWorkoutsPage'),
  nutrition: () => import('../NutritionPage'),
  explore: () => import('../ExplorePage'),
  'pre-register': () => import('../PreRegistrationPage'),
  'admin-panel': () => import('../AdminPanelPage'),
  'trainer-panel': () => import('../TrainerPanelPage'),
  membership: () => import('../MembershipPage'),
  classes: () => import('../ClassesPage'),
  kvkk: () => import('../KvkkPage'),
  'ai-modal': () => import('../AiRoutineGeneratorModal'),
} as const;

export type PrefetchTarget = keyof typeof routeLoaders;
export type RouteLoaderMap = Record<PrefetchTarget, () => Promise<unknown>>;

export interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

const STATIC_PATH_TARGETS: Readonly<Record<string, PrefetchTarget>> = {
  '/kesfet': 'explore',
  '/ders-programi': 'classes',
  '/uyelik': 'membership',
  '/beslenme': 'nutrition',
  '/favoriler': 'favorites',
  '/profil': 'profile',
  '/antrenmanlarim': 'my-workouts',
  '/paylas': 'share-workout',
  '/on-kayit': 'pre-register',
  '/antrenor': 'trainer-panel',
  '/antrenor-paneli': 'trainer-panel',
  '/yonetim': 'admin-panel',
  '/yonetici': 'admin-panel',
  '/yonetici-paneli': 'admin-panel',
  '/admin': 'admin-panel',
  '/giris': 'login',
  '/kayit': 'register',
  '/sifremi-unuttum': 'forgot-password',
  '/kvkk': 'kvkk',
};

const prefetchedCache = new Map<PrefetchTarget, Promise<unknown>>();

export function resetPrefetchCacheForTests(): void {
  prefetchedCache.clear();
}

export function isTargetPrefetched(target: PrefetchTarget): boolean {
  return prefetchedCache.has(target);
}

export function shouldSkipPrefetch(
  connectionOverride?: NetworkInformationLike | null
): boolean {
  const conn =
    connectionOverride !== undefined
      ? connectionOverride
      : typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkInformationLike })
            .connection
        : undefined;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

export function resolvePrefetchTarget(
  targetOrPath: string
): PrefetchTarget | null {
  if (!targetOrPath) return null;
  if (targetOrPath in routeLoaders) {
    return targetOrPath as PrefetchTarget;
  }
  const cleanPath = targetOrPath.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (cleanPath in STATIC_PATH_TARGETS) {
    return STATIC_PATH_TARGETS[cleanPath];
  }
  if (cleanPath.startsWith('/rutin/')) {
    return 'explore';
  }
  return null;
}

export function prefetchTarget(
  target: PrefetchTarget,
  options?: {
    loaders?: Partial<RouteLoaderMap>;
    connection?: NetworkInformationLike | null;
  }
): Promise<unknown> | null {
  if (shouldSkipPrefetch(options?.connection)) {
    return null;
  }

  const existing = prefetchedCache.get(target);
  if (existing) {
    return existing;
  }

  const loader = options?.loaders?.[target] ?? routeLoaders[target];
  if (!loader) {
    return null;
  }

  try {
    const promise = Promise.resolve(loader()).catch(() => {
      prefetchedCache.delete(target);
      return null;
    });
    prefetchedCache.set(target, promise);
    return promise;
  } catch {
    prefetchedCache.delete(target);
    return null;
  }
}

export function prefetchPath(
  path: string,
  options?: {
    loaders?: Partial<RouteLoaderMap>;
    connection?: NetworkInformationLike | null;
  }
): Promise<unknown> | null {
  const target = resolvePrefetchTarget(path);
  return target ? prefetchTarget(target, options) : null;
}

export function getPrefetchHandlers(targetOrPath: string): {
  onMouseEnter: () => void;
  onFocus: () => void;
  onTouchStart: () => void;
} {
  const trigger = () => {
    const target = resolvePrefetchTarget(targetOrPath);
    if (target) {
      void prefetchTarget(target);
    }
  };

  return {
    onMouseEnter: trigger,
    onFocus: trigger,
    onTouchStart: trigger,
  };
}
