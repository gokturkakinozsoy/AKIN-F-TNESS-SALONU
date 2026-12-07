import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { EQUIPMENT_LIST } from '../data/equipment';
import {
  saveUserGoalSelection,
  toggleUserEquipmentFavorite,
} from '../services/userAccountService';
import type {
  EquipmentItem,
  GoalId,
  LevelType,
  UserProfileData,
  UserRole,
} from '../types/fitness';
import {
  useFirestoreCollectionQuery,
  useFirestoreDocumentQuery,
} from './useFirestoreSubscriptionQuery';
import {
  isBootstrapAdminEmail,
  isVerifiedBootstrapAdminEmail,
} from '../../shared/auth/bootstrapAdmin';

export function useUserAccount(
  showToast: (msg: string) => void,
  onRequireLogin?: () => void,
  onLogoutComplete?: () => void
) {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [authVersion, setAuthVersion] = useState(0);

  const [selectedGoal, setSelectedGoal] = useState<GoalId>('baslangic');
  const [selectedLevel, setSelectedLevel] = useState<LevelType>('Başlangıç');
  const [activeEquipment, setActiveEquipment] = useState<EquipmentItem>(
    EQUIPMENT_LIST[0]
  );

  const [userRole, setUserRole] = useState<UserRole>('kullanici');
  const [roleReady, setRoleReady] = useState(false);
  const [togglingFavId, setTogglingFavId] = useState<string | null>(null);
  const [profileHeightCm, setProfileHeightCm] = useState<number>(175);
  const [profileWeightKg, setProfileWeightKg] = useState<number>(72);
  const [profileWeeklyDays, setProfileWeeklyDays] = useState<number>(3);

  const favUid = authReady && currentUser ? currentUser.uid : '';
  const favCollectionPath = favUid ? `users/${favUid}/favorites` : '';
  const { data: favoriteIds } = useFirestoreCollectionQuery<string>({
    queryKey: ['userFavorites', favUid || 'anon'],
    firestorePath: favCollectionPath || 'favorites',
    enabled: Boolean(favUid),
    buildQuery: () =>
      query(collection(db, favCollectionPath), where('userId', '==', favUid)),
    mapSnapshot: (snapshot) => {
      const ids: string[] = [];
      snapshot.forEach((docSnap) => ids.push(docSnap.id));
      return ids;
    },
  });

  const userInitInProgressRef = useRef<string | null>(null);
  const roleInitInProgressRef = useRef<string | null>(null);
  const roleUpgradeInProgressRef = useRef<string | null>(null);
  const isAdminRecordRef = useRef<boolean>(false);
  const isolatedRoleRef = useRef<UserRole | null>(null);
  const legacyRoleRef = useRef<UserRole | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (!user) {
        setUserRole('kullanici');
        setRoleReady(true);
        userInitInProgressRef.current = null;
        roleInitInProgressRef.current = null;
        roleUpgradeInProgressRef.current = null;
        isAdminRecordRef.current = false;
        isolatedRoleRef.current = null;
        legacyRoleRef.current = null;
      } else {
        isAdminRecordRef.current = isVerifiedBootstrapAdminEmail(
          user.email,
          user.emailVerified
        );
        setRoleReady(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const activeUid = authReady && currentUser ? currentUser.uid : '';

  const {
    data: roleDocState,
    isLoading: roleDocLoading,
    error: roleDocError,
  } = useFirestoreDocumentQuery<{
    loaded: boolean;
    exists: boolean;
    rol: UserRole | null;
  }>({
    queryKey: ['userRoleDoc', activeUid || 'anon'],
    firestorePath: activeUid ? `userRoles/${activeUid}` : 'userRoles/anon',
    enabled: Boolean(activeUid),
    silentError: true,
    initialData: { loaded: false, exists: false, rol: null },
    buildRef: () => doc(db, 'userRoles', activeUid),
    mapSnapshot: (snap) => {
      if (!snap.exists()) return { loaded: true, exists: false, rol: null };
      const data = snap.data() as { rol?: unknown };
      const rol =
        data.rol === 'yonetici' ||
        data.rol === 'antrenor' ||
        data.rol === 'kullanici'
          ? data.rol
          : 'kullanici';
      return { loaded: true, exists: true, rol };
    },
  });

  const { data: userDocState } = useFirestoreDocumentQuery<{
    loaded: boolean;
    exists: boolean;
    data: UserProfileData | null;
  }>({
    queryKey: ['userProfileDoc', activeUid || 'anon'],
    firestorePath: activeUid ? `users/${activeUid}` : 'users/anon',
    enabled: Boolean(activeUid),
    initialData: { loaded: false, exists: false, data: null },
    buildRef: () => doc(db, 'users', activeUid),
    mapSnapshot: (snap) => ({
      loaded: true,
      exists: snap.exists(),
      data: snap.exists() ? (snap.data() as UserProfileData) : null,
    }),
  });

  useEffect(() => {
    if (!authReady || !currentUser) return;
    const uid = currentUser.uid;
    let cancelled = false;

    const recomputeEffectiveRole = () => {
      if (isAdminRecordRef.current) {
        setUserRole('yonetici');
        return;
      }
      if (isolatedRoleRef.current) {
        setUserRole(isolatedRoleRef.current);
        return;
      }
      if (legacyRoleRef.current) {
        setUserRole(legacyRoleRef.current);
        return;
      }
      setUserRole('kullanici');
    };

    if (isVerifiedBootstrapAdminEmail(currentUser.email, currentUser.emailVerified)) {
      isAdminRecordRef.current = true;
      recomputeEffectiveRole();
      return () => {
        cancelled = true;
      };
    }

    void (async () => {
      try {
        const tokenRes = await currentUser.getIdTokenResult();
        if (cancelled) return;
        const claims = tokenRes.claims as { admin?: unknown; role?: unknown };
        if (claims.admin === true || claims.role === 'yonetici') {
          isAdminRecordRef.current = true;
          recomputeEffectiveRole();
          return;
        }
      } catch {
        // Claims kontrolü başarısız olursa admins/{uid} ve userRoles/{uid} dinleyicileri kullanılır.
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        if (!cancelled && adminSnap.exists()) {
          isAdminRecordRef.current = true;
          recomputeEffectiveRole();
        }
      } catch {
        // Yönetici olmayan kullanıcılar için admins/{uid} yoksa veya erişim yoksa sessizce devam edilir.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, authVersion, currentUser]);

  useEffect(() => {
    if (!authReady || !currentUser) return;
    const uid = currentUser.uid;
    const isVerifiedOwnerAdmin = isVerifiedBootstrapAdminEmail(
      currentUser.email,
      currentUser.emailVerified
    );

    if (isVerifiedOwnerAdmin) {
      isAdminRecordRef.current = true;
    }

    const recomputeEffectiveRole = () => {
      if (isAdminRecordRef.current) {
        setUserRole('yonetici');
        return;
      }
      if (isolatedRoleRef.current) {
        setUserRole(isolatedRoleRef.current);
        return;
      }
      if (legacyRoleRef.current) {
        setUserRole(legacyRoleRef.current);
        return;
      }
      setUserRole('kullanici');
    };

    if (roleDocError) {
      recomputeEffectiveRole();
      setRoleReady(true);
    } else if (roleDocState.loaded) {
      isolatedRoleRef.current = roleDocState.exists ? roleDocState.rol : null;
      recomputeEffectiveRole();
      setRoleReady(true);

      if (!roleDocState.exists && roleInitInProgressRef.current !== uid) {
        roleInitInProgressRef.current = uid;
        void setDoc(doc(db, 'userRoles', uid), {
          userId: uid,
          rol: isVerifiedOwnerAdmin ? 'yonetici' : 'kullanici',
          ...(isVerifiedOwnerAdmin ? { updatedBy: uid } : {}),
          updatedAt: serverTimestamp(),
        }).catch(() => {
          roleInitInProgressRef.current = null;
        });
      } else if (
        isVerifiedOwnerAdmin &&
        roleDocState.exists &&
        roleDocState.rol !== 'yonetici' &&
        roleUpgradeInProgressRef.current !== uid
      ) {
        roleUpgradeInProgressRef.current = uid;
        void updateDoc(doc(db, 'userRoles', uid), {
          rol: 'yonetici',
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          roleUpgradeInProgressRef.current = null;
        });
      }
    } else if (!roleDocLoading && !roleDocState.loaded) {
      recomputeEffectiveRole();
      setRoleReady(true);
    }
  }, [authReady, authVersion, currentUser, roleDocError, roleDocLoading, roleDocState]);

  useEffect(() => {
    if (!authReady || !currentUser || !userDocState.loaded) return;
    const uid = currentUser.uid;
    const userDocPath = `users/${uid}`;

    const recomputeEffectiveRole = () => {
      if (isAdminRecordRef.current) {
        setUserRole('yonetici');
        return;
      }
      if (isolatedRoleRef.current) {
        setUserRole(isolatedRoleRef.current);
        return;
      }
      if (legacyRoleRef.current) {
        setUserRole(legacyRoleRef.current);
        return;
      }
      setUserRole('kullanici');
    };

    if (userDocState.exists && userDocState.data) {
      const data = userDocState.data;
      if (
        data.rol === 'yonetici' ||
        data.rol === 'antrenor' ||
        data.rol === 'kullanici'
      ) {
        legacyRoleRef.current = data.rol;
      } else {
        legacyRoleRef.current = null;
      }
      recomputeEffectiveRole();

      if (data.goal) {
        setSelectedGoal(data.goal as GoalId);
        const firstMatch = EQUIPMENT_LIST.find((eq) =>
          eq.goal.includes(data.goal as GoalId)
        );
        if (firstMatch) setActiveEquipment(firstMatch);
      }
      if (data.level) setSelectedLevel(data.level);
      if (typeof data.heightCm === 'number') setProfileHeightCm(data.heightCm);
      if (typeof data.weightKg === 'number') setProfileWeightKg(data.weightKg);
      if (typeof data.weeklyDays === 'number') {
        setProfileWeeklyDays(data.weeklyDays);
      }
    } else if (userInitInProgressRef.current !== uid) {
      userInitInProgressRef.current = uid;
      const defaultDisplayName = (
        currentUser.displayName ||
        currentUser.email?.split('@')[0] ||
        'Üye'
      ).slice(0, 100);
      void setDoc(doc(db, 'users', uid), {
        userId: uid,
        displayName: defaultDisplayName,
        goal: 'baslangic',
        level: 'Başlangıç',
        heightCm: 175,
        weightKg: 72,
        weeklyDays: 3,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, userDocPath);
      });
    }
  }, [authReady, currentUser, userDocState]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      onLogoutComplete?.();
    } catch (error) {
      console.error('Çıkış yapılırken hata oluştu:', error);
    }
  };

  const handleSelectGoal = async (newGoal: GoalId) => {
    setSelectedGoal(newGoal);
    const firstMatch = EQUIPMENT_LIST.find((eq) => eq.goal.includes(newGoal));
    if (firstMatch) setActiveEquipment(firstMatch);

    if (currentUser) {
      await saveUserGoalSelection(currentUser, {
        goal: newGoal,
        level: selectedLevel,
        heightCm: profileHeightCm,
        weightKg: profileWeightKg,
        weeklyDays: profileWeeklyDays,
      });
    }
  };

  const handleToggleFavorite = async (item: EquipmentItem) => {
    if (!currentUser) {
      onRequireLogin?.();
      return;
    }

    const isFav = favoriteIds.includes(item.id);
    setTogglingFavId(item.id);

    try {
      await toggleUserEquipmentFavorite(currentUser, item, isFav);
      showToast(
        isFav
          ? `${item.name} favorilerden çıkarıldı`
          : `⭐ ${item.name} favorilerinize eklendi`
      );
    } finally {
      setTogglingFavId(null);
    }
  };

  const refreshAccountAuth = useCallback(async (): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) return false;
    try {
      await user.reload();
      await user.getIdToken(true);
      const reloaded = auth.currentUser;
      setCurrentUser(reloaded);
      setAuthVersion((v) => v + 1);
      return Boolean(reloaded?.emailVerified);
    } catch {
      return false;
    }
  }, []);

  const pendingAdminVerification = Boolean(
    authReady &&
      roleReady &&
      currentUser &&
      isBootstrapAdminEmail(currentUser.email) &&
      !currentUser.emailVerified &&
      userRole !== 'yonetici'
  );

  return {
    currentUser,
    setCurrentUser,
    authReady,
    roleReady,
    selectedGoal,
    setSelectedGoal,
    selectedLevel,
    setSelectedLevel,
    activeEquipment,
    setActiveEquipment,
    userRole,
    favoriteIds,
    togglingFavId,
    profileHeightCm,
    profileWeightKg,
    profileWeeklyDays,
    pendingAdminVerification,
    refreshAccountAuth,
    handleLogout,
    handleSelectGoal,
    handleToggleFavorite,
  };
}
