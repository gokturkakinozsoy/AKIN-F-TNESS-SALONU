import { useEffect, useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AppNotificationDoc,
  AppointmentDoc,
  ClassBookingDoc,
  GroupClassDoc,
  PushNotificationPreferences,
  TrainingAppointmentDoc,
} from '../types/fitness';
import {
  resolveGymAppointmentUtc,
  resolveNextGroupClassOccurrence,
  resolveTrainingAppointmentUtc,
} from '../utils/icsCalendar';
import { showLocalPushNotification } from '../utils/webPushNotifications';
import { notifyToast } from '../utils/toast';
import { useFirestoreCollectionQuery } from './useFirestoreSubscriptionQuery';

export interface UpcomingReminderEvent {
  dedupeKey: string;
  kind: 'gym_tour' | 'pt_session' | 'group_class';
  title: string;
  body: string;
  url: string;
  startsAtMs: number;
  minutesRemaining: number;
}

export function evaluateUpcomingReminderCandidates(params: {
  uid: string;
  nowMs: number;
  minutesBefore: number;
  preferences: PushNotificationPreferences;
  gymAppointments: AppointmentDoc[];
  trainingAppointments: TrainingAppointmentDoc[];
  groupClasses: GroupClassDoc[];
  enrolledClassIds: Set<string>;
}): UpcomingReminderEvent[] {
  const {
    uid,
    nowMs,
    minutesBefore,
    preferences,
    gymAppointments,
    trainingAppointments,
    groupClasses,
    enrolledClassIds,
  } = params;

  const windowMs = Math.max(15, minutesBefore || 60) * 60_000;
  const nowDate = new Date(nowMs);
  const dueEvents: UpcomingReminderEvent[] = [];

  if (preferences.approvedAppointments) {
    for (const apt of gymAppointments) {
      if (apt.status !== 'yayında') continue;
      const startUtc = resolveGymAppointmentUtc(apt);
      if (!startUtc) continue;
      const diffMs = startUtc.getTime() - nowMs;
      if (diffMs > 0 && diffMs <= windowMs) {
        const minsLeft = Math.max(1, Math.round(diffMs / 60_000));
        dueEvents.push({
          dedupeKey: `akin_push_rem_${uid}_tour_${apt.id}_${apt.appointmentDate}_${apt.appointmentSlot}`,
          kind: 'gym_tour',
          title: 'Salon Randevuna 1 Saat Kaldı',
          body: `${apt.appointmentSlot} TRT salon tanıtım randevunuz ${minsLeft} dakika içinde başlıyor.`,
          url: '/profil',
          startsAtMs: startUtc.getTime(),
          minutesRemaining: minsLeft,
        });
      }
    }

    for (const pt of trainingAppointments) {
      if (pt.status !== 'onaylandı') continue;
      const startUtc = resolveTrainingAppointmentUtc(pt);
      if (!startUtc) continue;
      const diffMs = startUtc.getTime() - nowMs;
      if (diffMs > 0 && diffMs <= windowMs) {
        const minsLeft = Math.max(1, Math.round(diffMs / 60_000));
        dueEvents.push({
          dedupeKey: `akin_push_rem_${uid}_pt_${pt.id}_${pt.appointmentDate}_${pt.appointmentTime}`,
          kind: 'pt_session',
          title: '1:1 Antrenmanına Az Kaldı',
          body: `${pt.trainerName} ile ${pt.focusArea} seansınız ${minsLeft} dakika sonra (${pt.appointmentTime}) başlıyor.`,
          url: '/antrenmanlarim',
          startsAtMs: startUtc.getTime(),
          minutesRemaining: minsLeft,
        });
      }
    }
  }

  if (preferences.upcomingClasses) {
    for (const cls of groupClasses) {
      if (!cls.isActive) continue;
      if (!enrolledClassIds.has(cls.id) && !enrolledClassIds.has(cls.classId)) {
        continue;
      }
      const occ = resolveNextGroupClassOccurrence(cls, nowDate);
      if (!occ) continue;
      const diffMs = occ.startUtc.getTime() - nowMs;
      if (diffMs > 0 && diffMs <= windowMs) {
        const minsLeft = Math.max(1, Math.round(diffMs / 60_000));
        dueEvents.push({
          dedupeKey: `akin_push_rem_${uid}_class_${cls.id}_${occ.dateStr}_${occ.startTime}`,
          kind: 'group_class',
          title: `Grup Dersine ${minsLeft} Dk Kaldı`,
          body: `${cls.title} (${cls.studioRoom}) · Eğitmen ${cls.instructorName}, saat ${occ.startTime} TRT'de başlıyor.`,
          url: '/ders-programi',
          startsAtMs: occ.startUtc.getTime(),
          minutesRemaining: minsLeft,
        });
      }
    }
  }

  return dueEvents.sort((a, b) => a.startsAtMs - b.startsAtMs);
}

function readDedupeSent(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function markDedupeSent(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Ignore storage quota errors
  }
}

interface UseUpcomingReminderSchedulerParams {
  currentUser: User | null;
  notifications: AppNotificationDoc[];
  isPushActive: boolean;
  preferences: PushNotificationPreferences;
}

export function useUpcomingReminderScheduler({
  currentUser,
  notifications,
  isPushActive,
  preferences,
}: UseUpcomingReminderSchedulerParams) {
  const uid = currentUser?.uid ?? 'anon';
  const subscriptionsEnabled = Boolean(currentUser) && isPushActive;

  const { data: gymAppointments = [] } =
    useFirestoreCollectionQuery<AppointmentDoc>({
      queryKey: ['pushReminderTourApts', uid],
      firestorePath: `users/${uid}/appointments`,
      enabled: subscriptionsEnabled && preferences.approvedAppointments,
      initialData: [],
      silentError: true,
      buildQuery: () =>
        query(collection(db, `users/${uid}/appointments`), limit(30)),
      mapSnapshot: (snapshot) => {
        const list: AppointmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<AppointmentDoc, 'id'>),
          });
        });
        return list;
      },
    });

  const { data: trainingAppointments = [] } =
    useFirestoreCollectionQuery<TrainingAppointmentDoc>({
      queryKey: ['pushReminderPtApts', uid],
      firestorePath: 'trainingAppointments',
      enabled: subscriptionsEnabled && preferences.approvedAppointments,
      initialData: [],
      silentError: true,
      buildQuery: () =>
        query(
          collection(db, 'trainingAppointments'),
          where('memberId', '==', uid),
          limit(30)
        ),
      mapSnapshot: (snapshot) => {
        const list: TrainingAppointmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainingAppointmentDoc, 'id'>),
          });
        });
        return list;
      },
    });

  const { data: groupClasses = [] } = useFirestoreCollectionQuery<GroupClassDoc>({
    queryKey: ['pushReminderGroupClasses'],
    firestorePath: 'groupClasses',
    enabled: subscriptionsEnabled && preferences.upcomingClasses,
    initialData: [],
    silentError: true,
    buildQuery: () =>
      query(collection(db, 'groupClasses'), where('isActive', '==', true), limit(50)),
    mapSnapshot: (snapshot) => {
      const list: GroupClassDoc[] = [];
      snapshot.forEach((docSnap) => {
        list.push({
          id: docSnap.id,
          ...(docSnap.data() as Omit<GroupClassDoc, 'id'>),
        });
      });
      return list;
    },
  });

  const { data: classBookings = [] } =
    useFirestoreCollectionQuery<ClassBookingDoc>({
      queryKey: ['pushReminderClassBookings', uid],
      firestorePath: 'bookings',
      enabled: subscriptionsEnabled && preferences.upcomingClasses,
      initialData: [],
      silentError: true,
      buildQuery: () =>
        query(collectionGroup(db, 'bookings'), where('userId', '==', uid), limit(40)),
      mapSnapshot: (snapshot) => {
        const list: ClassBookingDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<ClassBookingDoc, 'id'>),
          });
        });
        return list;
      },
    });

  const enrolledClassIds = useMemo(() => {
    const set = new Set<string>();
    for (const bk of classBookings) {
      set.add(bk.classId);
    }
    return set;
  }, [classBookings]);

  // 1) Yeni gelen onaylanmış randevu bildirimleri için anlık tarayıcı push uyarısı
  useEffect(() => {
    if (!subscriptionsEnabled || !preferences.approvedAppointments || !currentUser) {
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    for (const notif of notifications) {
      if (notif.isRead || notif.type !== 'appointment_status') continue;
      const createdSec = notif.createdAt?.seconds ?? nowSec;
      if (nowSec - createdSec > 900) continue; // Son 15 dakika içindeki yeni güncellemeler

      const key = `akin_push_notif_${currentUser.uid}_${notif.id}`;
      if (readDedupeSent(key)) continue;
      markDedupeSent(key);

      void showLocalPushNotification({
        title: notif.title,
        body: notif.message,
        tag: `notif_${notif.id}`,
        url:
          notif.actionView === 'my-workouts'
            ? '/antrenmanlarim'
            : notif.actionView === 'classes'
            ? '/ders-programi'
            : '/profil',
      });
    }
  }, [subscriptionsEnabled, preferences.approvedAppointments, currentUser, notifications]);

  // 2) Onaylı randevu ve kayıtlı grup dersleri için 1 saat kala hatırlatma zamanlayıcısı
  useEffect(() => {
    if (!subscriptionsEnabled || !currentUser) return;

    const runCheck = () => {
      const candidates = evaluateUpcomingReminderCandidates({
        uid: currentUser.uid,
        nowMs: Date.now(),
        minutesBefore: preferences.minutesBefore || 60,
        preferences,
        gymAppointments,
        trainingAppointments,
        groupClasses,
        enrolledClassIds,
      });

      for (const item of candidates) {
        if (readDedupeSent(item.dedupeKey)) continue;
        markDedupeSent(item.dedupeKey);

        void showLocalPushNotification({
          title: item.title,
          body: item.body,
          tag: item.dedupeKey,
          url: item.url,
        });
        notifyToast.info(`${item.title} — ${item.body}`);
      }
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 30_000);
    return () => window.clearInterval(intervalId);
  }, [
    subscriptionsEnabled,
    currentUser,
    preferences,
    gymAppointments,
    trainingAppointments,
    groupClasses,
    enrolledClassIds,
  ]);
}
