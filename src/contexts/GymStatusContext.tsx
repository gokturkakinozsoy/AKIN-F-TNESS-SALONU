import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useFirestoreDocumentQuery } from '../hooks/useFirestoreSubscriptionQuery';
import { useMembershipData } from '../hooks/useMembershipData';
import { useNotifications } from '../hooks/useNotifications';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { useUpcomingReminderScheduler } from '../hooks/useUpcomingReminderScheduler';
import { DEFAULT_OCCUPANCY_MAX_CAPACITY } from '../services/gymClassService';
import { flushUserOfflineMutations } from '../services/offlineSyncService';
import {
  subscribeOfflineMutations,
  type OfflineMutationItem,
} from '../utils/offlineMutationQueue';
import type {
  GymCheckInDoc,
  GymOccupancyDoc,
  SharedRoutineDoc,
} from '../types/fitness';
import { useAuth } from './AuthContext';

const DEFAULT_OCCUPANCY: GymOccupancyDoc = {
  currentCount: 0,
  maxCapacity: DEFAULT_OCCUPANCY_MAX_CAPACITY,
  peakHoursNote:
    'Hafta içi 18:00–21:00 saatleri arası yoğunluk artışı beklenir.',
};

export interface GymStatusContextValue {
  occupancy: GymOccupancyDoc;
  membershipData: ReturnType<typeof useMembershipData>;
  lastOpenCheckIn: GymCheckInDoc | null;
  notificationData: ReturnType<typeof useNotifications>;
  pushData: ReturnType<typeof usePushNotifications>;
  editingRoutine: SharedRoutineDoc | null;
  setEditingRoutine: React.Dispatch<
    React.SetStateAction<SharedRoutineDoc | null>
  >;
  isAiModalOpen: boolean;
  aiModalInitialTab: 'plan' | 'form-coach';
  aiModalEquipment: string | undefined;
  openAiPlannerModal: () => void;
  openAiFormCoachModal: (equipmentName: string) => void;
  closeAiModal: () => void;
  openShareWorkout: () => void;
  pendingOfflineCount: number;
  syncingOfflineQueue: boolean;
  syncOfflineQueueNow: () => Promise<number>;
}

const GymStatusContext = createContext<GymStatusContextValue | null>(null);

export function GymStatusProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser, profileWeeklyDays, navigateProtected } = useAuth();

  const [editingRoutine, setEditingRoutine] = useState<SharedRoutineDoc | null>(
    null
  );
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiModalInitialTab, setAiModalInitialTab] = useState<
    'plan' | 'form-coach'
  >('plan');
  const [aiModalEquipment, setAiModalEquipment] = useState<string | undefined>(
    undefined
  );
  const [offlineMutations, setOfflineMutations] = useState<OfflineMutationItem[]>(
    []
  );
  const [syncingOfflineQueue, setSyncingOfflineQueue] = useState(false);

  const { data: occupancy } = useFirestoreDocumentQuery<GymOccupancyDoc>({
    queryKey: ['gymOccupancy'],
    firestorePath: 'gymStatus/occupancy',
    initialData: DEFAULT_OCCUPANCY,
    silentError: true,
    buildRef: () => doc(db, 'gymStatus', 'occupancy'),
    mapSnapshot: (docSnap) => {
      if (!docSnap.exists()) return DEFAULT_OCCUPANCY;
      const data = docSnap.data() as GymOccupancyDoc;
      return {
        currentCount: Math.max(0, Number(data.currentCount) || 0),
        maxCapacity: Math.max(
          10,
          Number(data.maxCapacity) || DEFAULT_OCCUPANCY_MAX_CAPACITY
        ),
        peakHoursNote: data.peakHoursNote || DEFAULT_OCCUPANCY.peakHoursNote,
        updatedBy: data.updatedBy,
        updatedAt: data.updatedAt,
      };
    },
  });

  const membershipData = useMembershipData(currentUser);

  const lastOpenCheckIn = useMemo(
    () =>
      membershipData.checkIns.find(
        (c) => c.checkInDate === membershipData.todayStr && !c.checkOutTime
      ) ?? null,
    [membershipData.checkIns, membershipData.todayStr]
  );

  const notificationData = useNotifications({
    currentUser,
    membership: membershipData.membership,
    effectiveStatus: membershipData.effectiveStatus,
    expiryReminder: membershipData.expiryReminder,
    checkIns: membershipData.checkIns,
    checkInsLoading: membershipData.checkInsLoading,
    membershipLoading: membershipData.membershipLoading,
    weeklyTargetDays: profileWeeklyDays,
  });

  const pushData = usePushNotifications(currentUser);

  useUpcomingReminderScheduler({
    currentUser,
    notifications: notificationData.notifications,
    isPushActive: pushData.isPushActive,
    preferences: pushData.preferences,
  });

  const openAiPlannerModal = useCallback(() => {
    setAiModalInitialTab('plan');
    setAiModalEquipment(undefined);
    setIsAiModalOpen(true);
  }, []);

  const openAiFormCoachModal = useCallback((equipmentName: string) => {
    setAiModalInitialTab('form-coach');
    setAiModalEquipment(equipmentName);
    setIsAiModalOpen(true);
  }, []);

  const closeAiModal = useCallback(() => {
    setIsAiModalOpen(false);
    setAiModalInitialTab('plan');
    setAiModalEquipment(undefined);
  }, []);

  const openShareWorkout = useCallback(() => {
    setEditingRoutine(null);
    navigateProtected('share-workout');
  }, [navigateProtected]);

  const syncOfflineQueueNow = useCallback(async (): Promise<number> => {
    const uid = currentUser?.uid;
    if (!uid) return 0;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
    setSyncingOfflineQueue(true);
    try {
      const result = await flushUserOfflineMutations(uid);
      return result.syncedCount;
    } finally {
      setSyncingOfflineQueue(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    const uid = currentUser?.uid;
    if (!uid) {
      setOfflineMutations([]);
      return;
    }

    const unsubscribe = subscribeOfflineMutations(uid, setOfflineMutations);
    if (typeof navigator === 'undefined' || navigator.onLine) {
      void syncOfflineQueueNow();
    }

    const handleOnline = () => {
      void syncOfflineQueueNow();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', handleOnline);
    };
  }, [currentUser?.uid, syncOfflineQueueNow]);

  const value = useMemo<GymStatusContextValue>(
    () => ({
      occupancy,
      membershipData,
      lastOpenCheckIn,
      notificationData,
      pushData,
      editingRoutine,
      setEditingRoutine,
      isAiModalOpen,
      aiModalInitialTab,
      aiModalEquipment,
      openAiPlannerModal,
      openAiFormCoachModal,
      closeAiModal,
      openShareWorkout,
      pendingOfflineCount: offlineMutations.length,
      syncingOfflineQueue,
      syncOfflineQueueNow,
    }),
    [
      occupancy,
      membershipData,
      lastOpenCheckIn,
      notificationData,
      pushData,
      editingRoutine,
      isAiModalOpen,
      aiModalInitialTab,
      aiModalEquipment,
      openAiPlannerModal,
      openAiFormCoachModal,
      closeAiModal,
      openShareWorkout,
      offlineMutations.length,
      syncingOfflineQueue,
      syncOfflineQueueNow,
    ]
  );

  return (
    <GymStatusContext.Provider value={value}>
      {children}
    </GymStatusContext.Provider>
  );
}

export function useOptionalGymStatus(): GymStatusContextValue | null {
  return useContext(GymStatusContext);
}

export function useGymStatus(): GymStatusContextValue {
  const ctx = useContext(GymStatusContext);
  if (!ctx) {
    throw new Error('useGymStatus must be used within a GymStatusProvider');
  }
  return ctx;
}
