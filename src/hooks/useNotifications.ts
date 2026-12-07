import { useMemo, useRef, useState } from 'react';
import { useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { useQuery } from '@tanstack/react-query';
import { db } from '../firebase';
import type {
  AppNotificationDoc,
  GymCheckInDoc,
  MembershipStatus,
  UserMembershipDoc,
  WorkoutLogDoc,
} from '../types/fitness';
import {
  daysBetweenDates,
  type ExpiryReminderInfo,
  formatTurkishDate,
  getTurkeyDateStr,
} from '../utils/membershipHelpers';
import {
  createDeterministicNotificationIfMissing,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  removeUserNotification,
} from '../services/notificationService';
import { useFirestoreCollectionQuery } from './useFirestoreSubscriptionQuery';

interface UseNotificationsParams {
  currentUser: User | null;
  membership: UserMembershipDoc | null;
  effectiveStatus: MembershipStatus | 'yok';
  expiryReminder: ExpiryReminderInfo | null;
  checkIns: GymCheckInDoc[];
  checkInsLoading: boolean;
  membershipLoading: boolean;
  weeklyTargetDays: number;
}

function getMondayKey(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  const wy = dt.getUTCFullYear();
  const wm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const wd = String(dt.getUTCDate()).padStart(2, '0');
  return `${wy}-${wm}-${wd}`;
}

export function useNotifications({
  currentUser,
  membership,
  effectiveStatus,
  expiryReminder,
  checkIns,
  checkInsLoading,
  membershipLoading,
  weeklyTargetDays,
}: UseNotificationsParams) {
  const uid = currentUser?.uid ?? 'anon';
  const [busyId, setBusyId] = useState<string | null>(null);
  const evaluatedKeyRef = useRef<string>('');

  const { data: notifications, isLoading: loading } =
    useFirestoreCollectionQuery<AppNotificationDoc>({
      queryKey: ['notifications', uid],
      firestorePath: `users/${uid}/notifications`,
      enabled: Boolean(currentUser),
      initialData: [],
      buildQuery: () =>
        query(
          collection(db, `users/${uid}/notifications`),
          where('userId', '==', uid),
          limit(80)
        ),
      mapSnapshot: (snapshot) => {
        const list: AppNotificationDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<AppNotificationDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          const secDiff =
            (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
          if (secDiff !== 0) return secDiff;
          return a.isRead === b.isRead ? 0 : a.isRead ? 1 : -1;
        });
        return list;
      },
    });

  const { data: workoutLogs = [], isFetched: workoutLogsLoaded } = useQuery<
    WorkoutLogDoc[]
  >({
    queryKey: ['notificationWorkoutLogs', uid],
    enabled: Boolean(currentUser),
    queryFn: async () => {
      if (!currentUser) return [];
      const logsQ = query(
        collection(db, `users/${currentUser.uid}/workoutLogs`),
        where('userId', '==', currentUser.uid),
        limit(40)
      );
      try {
        const snapshot = await getDocs(logsQ);
        const list: WorkoutLogDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<WorkoutLogDoc, 'id'>),
          });
        });
        list.sort((a, b) => b.performedDate.localeCompare(a.performedDate));
        return list;
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!currentUser) {
      evaluatedKeyRef.current = '';
    }
  }, [currentUser]);

  // Otomatik Üyelik Bitiş, Antrenman Günü ve Devamsızlık Hatırlatmaları
  useEffect(() => {
    if (
      !currentUser ||
      membershipLoading ||
      checkInsLoading ||
      !workoutLogsLoaded
    ) {
      return;
    }

    const todayStr = getTurkeyDateStr();
    const weekStartStr = getMondayKey(todayStr);
    const signature = `${currentUser.uid}_${todayStr}_${membership?.endDate || 'none'}_${effectiveStatus}_${checkIns[0]?.checkInDate || 'noch'}_${workoutLogs[0]?.performedDate || 'nolog'}_${weeklyTargetDays}`;
    if (evaluatedKeyRef.current === signature) return;
    evaluatedKeyRef.current = signature;

    const memberDisplayName =
      currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye';

    // 1. Üyelik bitiş tarihi bildirimi (son 7 gün veya süresi dolmuş)
    if (expiryReminder && membership) {
      const isExpired = expiryReminder.type === 'expired';
      const deterministicId = isExpired
        ? `notif_mem_exp_${membership.endDate}`
        : `notif_mem_soon_${membership.endDate}`;

      void createDeterministicNotificationIfMissing({
        recipientUserId: currentUser.uid,
        senderId: currentUser.uid,
        senderName: 'Üyelik Takibi',
        type: 'membership_expiry',
        title: isExpired
          ? 'Üyelik Süreniz Doldu'
          : expiryReminder.daysLeft === 0
            ? 'Üyeliğiniz Bugün Sona Eriyor'
            : `Üyeliğinizin Bitmesine ${expiryReminder.daysLeft} Gün Kaldı`,
        message: isExpired
          ? `${membership.packageName} paketiniz ${formatTurkishDate(membership.endDate)} tarihinde sona erdi. Kesintisiz salon girişi için üyeliğinizi yenileyebilirsiniz.`
          : `${membership.packageName} paketinizin bitiş tarihi ${formatTurkishDate(membership.endDate)}. Süre dolmadan yenileme yapabilirsiniz.`,
        actionView: 'membership',
        relatedId: membership.packageId,
        deterministicId,
      });
    }

    // 2. Uzun süredir salona gelmeyen üyeye hatırlatma (>= 5 gün giriş/antrenman yoksa)
    const lastCheckInDate = checkIns[0]?.checkInDate || '';
    const lastWorkoutDate = workoutLogs[0]?.performedDate || '';
    const lastActivityDate =
      lastCheckInDate >= lastWorkoutDate ? lastCheckInDate : lastWorkoutDate;

    let inactiveDays = 0;
    if (lastActivityDate) {
      inactiveDays = daysBetweenDates(lastActivityDate, todayStr);
    } else if (membership && effectiveStatus === 'aktif') {
      inactiveDays = daysBetweenDates(membership.startDate, todayStr);
    }

    if (inactiveDays >= 5) {
      void createDeterministicNotificationIfMissing({
        recipientUserId: currentUser.uid,
        senderId: currentUser.uid,
        senderName: 'Akın Fitness Salonu',
        type: 'inactivity_reminder',
        title: `Seni Salonda Özledik, ${memberDisplayName}!`,
        message: lastActivityDate
          ? `Son salon aktivitenin üzerinden ${inactiveDays} gün geçti. Kısa bir esneme veya hafif tempolu bir seansla ritmini yeniden yakalayabilirsin.`
          : `Üyeliğin aktif ancak henüz ilk salon girişini yapmadın. QR kartınla bugün ilk antrenmanına başlayabilirsin.`,
        actionView: 'membership',
        deterministicId: `notif_inactive_${weekStartStr}`,
      });
    } else {
      // 3. Antrenman günü hatırlatması (hedef tamamlanmadıysa ve bugün antrenman kaydı yoksa)
      const workedOutToday =
        lastWorkoutDate === todayStr || lastCheckInDate === todayStr;
      const weekSessions = workoutLogs.filter(
        (l) => l.performedDate >= weekStartStr
      ).length;

      if (!workedOutToday && weekSessions < weeklyTargetDays) {
        const remainingThisWeek = Math.max(1, weeklyTargetDays - weekSessions);
        void createDeterministicNotificationIfMissing({
          recipientUserId: currentUser.uid,
          senderId: currentUser.uid,
          senderName: 'Antrenman Hatırlatıcısı',
          type: 'workout_reminder',
          title: 'Bugün Antrenman Günün Olabilir',
          message: `Bu hafta ${weeklyTargetDays} günlük hedefinin ${weekSessions} seansını tamamladın. Haftalık serini korumak için ${remainingThisWeek} seans daha planlayabilirsin.`,
          actionView: 'my-workouts',
          deterministicId: `notif_workout_${todayStr}`,
        });
      }
    }
  }, [
    currentUser,
    membership,
    effectiveStatus,
    expiryReminder,
    checkIns,
    checkInsLoading,
    membershipLoading,
    workoutLogs,
    workoutLogsLoaded,
    weeklyTargetDays,
  ]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const markAsRead = async (notificationId: string) => {
    if (!currentUser) return;
    setBusyId(notificationId);
    try {
      await markNotificationAsRead(currentUser.uid, notificationId);
    } finally {
      setBusyId(null);
    }
  };

  const markAllAsRead = async () => {
    if (!currentUser) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    setBusyId('all');
    try {
      await markAllNotificationsAsRead(currentUser.uid, unread);
    } finally {
      setBusyId(null);
    }
  };

  const removeNotification = async (notificationId: string) => {
    if (!currentUser) return;
    setBusyId(notificationId);
    try {
      await removeUserNotification(currentUser.uid, notificationId);
    } finally {
      setBusyId(null);
    }
  };

  return {
    notifications,
    unreadCount,
    loading,
    busyId,
    markAsRead,
    markAllAsRead,
    removeNotification,
  };
}
