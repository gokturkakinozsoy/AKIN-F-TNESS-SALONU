import type React from 'react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { updateProfile } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useMutation, useQuery } from '@tanstack/react-query';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  useFirestoreCollectionQuery,
  useFirestoreDocumentQuery,
} from './useFirestoreSubscriptionQuery';
import type {
  AppointmentDoc,
  ContentStatus,
  GoalId,
  LevelType,
  SupportedTimezone,
  UserProfileData,
  UserRole,
  WorkoutPlanDoc,
} from '../types/fitness';
import {
  formatAppointmentDisplayLabel,
  releaseAppointmentSlot,
  reserveAppointmentSlot,
} from '../services/appointmentCalendarService';
import { isVerifiedBootstrapAdminEmail } from '../../shared/auth/bootstrapAdmin';

interface UseProfileDataProps {
  user: User;
  onProfileUpdated?: (goal: GoalId, level: LevelType) => void;
}

export function useProfileData({ user, onProfileUpdated }: UseProfileDataProps) {
  const defaultName = user.displayName || user.email?.split('@')[0] || 'Üye';
  const [userRole, setUserRole] = useState<UserRole>('kullanici');
  const isCoachAdmin = userRole === 'yonetici' || userRole === 'antrenor';

  const [displayName, setDisplayName] = useState(defaultName);
  const [goal, setGoal] = useState<GoalId>('baslangic');
  const [level, setLevel] = useState<LevelType>('Başlangıç');
  const [heightCm, setHeightCm] = useState<number>(175);
  const [weightKg, setWeightKg] = useState<number>(72);
  const [weeklyDays, setWeeklyDays] = useState<number>(3);
  const [kvkkConsent, setKvkkConsent] = useState<boolean>(false);
  const [kvkkConsentAtSeconds, setKvkkConsentAtSeconds] = useState<
    number | undefined
  >(undefined);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saveMessage, setSaveMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [planTitle, setPlanTitle] = useState('');
  const [planEquipment, setPlanEquipment] = useState('');
  const [planNotes, setPlanNotes] = useState('');
  const [planMessage, setPlanMessage] = useState('');

  const { data: appointments, isLoading: loadingAppointments } =
    useFirestoreCollectionQuery<AppointmentDoc>({
      queryKey: ['profileAppointments', user.uid],
      firestorePath: `users/${user.uid}/appointments`,
      buildQuery: () =>
        query(
          collection(db, `users/${user.uid}/appointments`),
          where('userId', '==', user.uid)
        ),
      mapSnapshot: (snapshot) => {
        const list: AppointmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<AppointmentDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        return list;
      },
    });

  const { data: workoutPlans, isLoading: loadingPlans } =
    useFirestoreCollectionQuery<WorkoutPlanDoc>({
      queryKey: ['profileWorkoutPlans', user.uid],
      firestorePath: 'workoutPlans',
      buildQuery: () =>
        query(collection(db, 'workoutPlans'), where('userId', '==', user.uid)),
      mapSnapshot: (snapshot) => {
        const list: WorkoutPlanDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<WorkoutPlanDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        return list;
      },
    });

  const { data: hasAdminDoc = false } = useQuery<boolean>({
    queryKey: ['adminDocExists', user.uid],
    queryFn: async () => {
      try {
        const snap = await getDoc(doc(db, 'admins', user.uid));
        return snap.exists();
      } catch {
        return false;
      }
    },
    staleTime: 5 * 60_000,
  });

  const { data: roleSnap } = useFirestoreDocumentQuery<{
    exists: boolean;
    rol: UserRole | null;
  }>({
    queryKey: ['userRoleDoc', user.uid],
    firestorePath: `userRoles/${user.uid}`,
    silentError: true,
    initialData: { exists: false, rol: null },
    buildRef: () => doc(db, 'userRoles', user.uid),
    mapSnapshot: (snap) => {
      if (!snap.exists()) return { exists: false, rol: null };
      const r = snap.data()?.rol;
      return {
        exists: true,
        rol:
          r === 'yonetici' || r === 'antrenor' || r === 'kullanici'
            ? r
            : 'kullanici',
      };
    },
  });

  const { data: profileSnap, isLoading: loadingProfileQuery } =
    useFirestoreDocumentQuery<{
      exists: boolean;
      data: UserProfileData | null;
    }>({
      queryKey: ['userProfileDoc', user.uid],
      firestorePath: `users/${user.uid}`,
      initialData: { exists: false, data: null },
      buildRef: () => doc(db, 'users', user.uid),
      mapSnapshot: (snap) => ({
        exists: snap.exists(),
        data: snap.exists() ? (snap.data() as UserProfileData) : null,
      }),
    });

  useEffect(() => {
    const profileData = profileSnap.data;
    const legacyRole =
      profileData?.rol === 'yonetici' ||
      profileData?.rol === 'antrenor' ||
      profileData?.rol === 'kullanici'
        ? profileData.rol
        : null;

    const isVerifiedOwnerAdmin = isVerifiedBootstrapAdminEmail(
      user.email,
      user.emailVerified
    );

    if (hasAdminDoc || isVerifiedOwnerAdmin) {
      setUserRole('yonetici');
    } else if (roleSnap.rol) {
      setUserRole(roleSnap.rol);
    } else if (legacyRole) {
      setUserRole(legacyRole);
    } else {
      setUserRole('kullanici');
    }

    if (profileData) {
      if (profileData.displayName) setDisplayName(profileData.displayName);
      if (profileData.goal) setGoal(profileData.goal);
      if (profileData.level) setLevel(profileData.level);
      if (typeof profileData.heightCm === 'number') setHeightCm(profileData.heightCm);
      if (typeof profileData.weightKg === 'number') setWeightKg(profileData.weightKg);
      if (typeof profileData.weeklyDays === 'number') {
        setWeeklyDays(profileData.weeklyDays);
      }
      setKvkkConsent(Boolean(profileData.kvkkConsent));
      setKvkkConsentAtSeconds(profileData.kvkkConsentAt?.seconds);
    }
    if (!loadingProfileQuery) {
      setLoadingProfile(false);
    }
  }, [hasAdminDoc, loadingProfileQuery, profileSnap, roleSnap, user.email, user.emailVerified]);

  const saveProfileMutation = useMutation({
    mutationFn: async (vars: {
      trimmedName: string;
      safeHeight: number;
      safeWeight: number;
      safeWeeklyDays: number;
    }) => {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          userId: user.uid,
          displayName: vars.trimmedName,
          goal,
          level,
          heightCm: vars.safeHeight,
          weightKg: vars.safeWeight,
          weeklyDays: vars.safeWeeklyDays,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (vars.safeWeight >= 20 && vars.safeWeight <= 400) {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const todayDate = `${y}-${m}-${d}`;
        const wlogId = `wlog_${Date.now()}`;
        await setDoc(doc(db, 'users', user.uid, 'weightLogs', wlogId), {
          userId: user.uid,
          weightKg: Math.round(vars.safeWeight * 10) / 10,
          recordedDate: todayDate,
          notes: 'Profil güncellemesi',
          createdAt: serverTimestamp(),
        });
      }

      if (user.displayName !== vars.trimmedName) {
        await updateProfile(user, { displayName: vars.trimmedName });
      }
    },
  });

  const createPlanMutation = useMutation({
    mutationFn: async (vars: {
      planId: string;
      payload: Record<string, unknown>;
    }) => {
      await setDoc(doc(db, 'workoutPlans', vars.planId), vars.payload);
    },
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage('');
    setErrorMessage('');

    const trimmedName = displayName.trim().slice(0, 100);
    if (!trimmedName) {
      setErrorMessage('Ad alanı boş bırakılamaz.');
      return;
    }

    const safeHeight = Math.min(300, Math.max(0, Number(heightCm) || 0));
    const safeWeight = Math.min(400, Math.max(0, Number(weightKg) || 0));
    const safeWeeklyDays = Math.min(7, Math.max(1, Number(weeklyDays) || 3));

    const profilePath = `users/${user.uid}`;
    try {
      await saveProfileMutation.mutateAsync({
        trimmedName,
        safeHeight,
        safeWeight,
        safeWeeklyDays,
      });

      if (onProfileUpdated) {
        onProfileUpdated(goal, level);
      }

      setSaveMessage(
        'Profil bilgilerin ve antrenman hedefin veritabanına kaydedildi.'
      );
      setTimeout(() => setSaveMessage(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    }
  };

  const handleCreateWorkoutPlan = async (
    initialStatus: 'taslak' | 'onay bekliyor'
  ) => {
    setPlanMessage('');
    const trimmedTitle = planTitle.trim().slice(0, 120);
    const trimmedEquip = planEquipment.trim().slice(0, 400);
    const trimmedNotes = planNotes.trim().slice(0, 500);

    if (trimmedTitle.length < 2 || trimmedEquip.length < 2) {
      setPlanMessage(
        'Lütfen program başlığı ve kullanılacak aletler alanlarını doldurun.'
      );
      return;
    }

    const planId = `plan_${Date.now()}`;
    const docPath = `workoutPlans/${planId}`;
    try {
      await createPlanMutation.mutateAsync({
        planId,
        payload: {
          userId: user.uid,
          authorName: (displayName.trim() || defaultName).slice(0, 100),
          title: trimmedTitle,
          goal,
          level,
          equipmentSummary: trimmedEquip,
          notes: trimmedNotes,
          status: initialStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
      setPlanTitle('');
      setPlanEquipment('');
      setPlanNotes('');
      setPlanMessage(
        initialStatus === 'taslak'
          ? 'Antrenman rotası "taslak" olarak kaydedildi.'
          : 'Antrenman rotası "onay bekliyor" durumuyla antrenör onayına gönderildi.'
      );
      setTimeout(() => setPlanMessage(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  };

  const handleUpdatePlanStatus = async (
    plan: WorkoutPlanDoc,
    newStatus: ContentStatus
  ) => {
    const docPath = `workoutPlans/${plan.id}`;
    try {
      await updateDoc(doc(db, 'workoutPlans', plan.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  };

  const handleDeleteWorkoutPlan = async (planId: string) => {
    const docPath = `workoutPlans/${planId}`;
    try {
      await deleteDoc(doc(db, 'workoutPlans', planId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  };

  const handleCancelAppointment = async (
    aptOrId: string | AppointmentDoc,
    cancelReason: string = ''
  ) => {
    const appointmentId = typeof aptOrId === 'string' ? aptOrId : aptOrId.id;
    const slotId = typeof aptOrId === 'string' ? undefined : aptOrId.slotId;
    const docPath = `users/${user.uid}/appointments/${appointmentId}`;
    try {
      if (typeof aptOrId === 'string' || !aptOrId.appointmentDate) {
        await deleteDoc(
          doc(db, 'users', user.uid, 'appointments', appointmentId)
        );
      } else {
        await updateDoc(doc(db, 'users', user.uid, 'appointments', appointmentId), {
          status: 'iptal edildi',
          cancelReason: cancelReason.trim().slice(0, 240) || 'Üye tarafından iptal edildi.',
        });
      }
      if (slotId) {
        await releaseAppointmentSlot(slotId);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  };

  const handleRescheduleAppointment = async (
    apt: AppointmentDoc,
    next: {
      appointmentDate: string;
      appointmentSlot: string;
      timezone: SupportedTimezone;
    }
  ): Promise<boolean> => {
    const docPath = `users/${user.uid}/appointments/${apt.id}`;
    try {
      const newSlotId = await reserveAppointmentSlot({
        slotType: 'tour',
        date: next.appointmentDate,
        time: next.appointmentSlot,
      });
      if (apt.slotId && apt.slotId !== newSlotId) {
        await releaseAppointmentSlot(apt.slotId);
      }
      const nextPreferred = formatAppointmentDisplayLabel(
        next.appointmentDate,
        next.appointmentSlot,
        next.timezone
      );
      await updateDoc(doc(db, 'users', user.uid, 'appointments', apt.id), {
        appointmentDate: next.appointmentDate,
        appointmentSlot: next.appointmentSlot,
        timezone: next.timezone,
        preferredTime: nextPreferred.slice(0, 100),
        slotId: newSlotId,
        rescheduledFrom: (apt.preferredTime || '').slice(0, 100),
        status: 'onay bekliyor',
      });
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.includes('kontenjan')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.UPDATE, docPath);
      return false;
    }
  };

  return {
    userRole,
    isCoachAdmin,
    displayName,
    setDisplayName,
    goal,
    setGoal,
    level,
    setLevel,
    heightCm,
    setHeightCm,
    weightKg,
    setWeightKg,
    weeklyDays,
    setWeeklyDays,
    kvkkConsent,
    kvkkConsentAtSeconds,
    loadingProfile,
    savingProfile: saveProfileMutation.isPending,
    saveMessage,
    errorMessage,
    appointments,
    loadingAppointments,
    workoutPlans,
    loadingPlans,
    planTitle,
    setPlanTitle,
    planEquipment,
    setPlanEquipment,
    planNotes,
    setPlanNotes,
    savingPlan: createPlanMutation.isPending,
    planMessage,
    handleSaveProfile,
    handleCreateWorkoutPlan,
    handleUpdatePlanStatus,
    handleDeleteWorkoutPlan,
    handleCancelAppointment,
    handleRescheduleAppointment,
  };
}
