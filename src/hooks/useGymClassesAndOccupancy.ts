import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  doc,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  ClassBookingDoc,
  GroupClassDoc,
  GymOccupancyDoc,
} from '../types/fitness';
import {
  buildDefaultWeeklyClasses,
  cancelGroupClassBooking,
  DEFAULT_OCCUPANCY_MAX_CAPACITY,
  enrollInGroupClass,
  getOccupancyStatusMeta,
} from '../services/gymClassService';
import {
  useFirestoreCollectionQuery,
  useFirestoreDocumentQuery,
} from './useFirestoreSubscriptionQuery';

const DEFAULT_OCCUPANCY: GymOccupancyDoc = {
  currentCount: 0,
  maxCapacity: DEFAULT_OCCUPANCY_MAX_CAPACITY,
  peakHoursNote: 'Hafta içi 18:00–21:00 saatleri arası yoğunluk artışı beklenir.',
};

export function useGymClassesAndOccupancy(
  currentUser: User | null,
  options?: { includeInactive?: boolean }
) {
  const includeInactive = Boolean(options?.includeInactive);
  const uid = currentUser?.uid ?? 'anon';
  const [busyClassId, setBusyClassId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const { data: occupancy, isLoading: occupancyLoading } =
    useFirestoreDocumentQuery<GymOccupancyDoc>({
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
  const occupancyLoaded = !occupancyLoading;

  const { data: remoteClasses, isLoading: classesLoading } =
    useFirestoreCollectionQuery<GroupClassDoc>({
      queryKey: ['groupClasses', includeInactive ? 'all' : 'active'],
      firestorePath: 'groupClasses',
      initialData: [],
      buildQuery: () =>
        includeInactive
          ? query(collection(db, 'groupClasses'), limit(60))
          : query(
              collection(db, 'groupClasses'),
              where('isActive', '==', true),
              limit(60)
            ),
      mapSnapshot: (snapshot) => {
        const list: GroupClassDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<GroupClassDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          if (a.classDate !== b.classDate) {
            return a.classDate.localeCompare(b.classDate);
          }
          return (a.startTime || '').localeCompare(b.startTime || '');
        });
        return list;
      },
    });

  const { data: myBookings, isLoading: bookingsLoading } =
    useFirestoreCollectionQuery<ClassBookingDoc>({
      queryKey: ['classBookings', uid],
      firestorePath: 'bookings',
      enabled: Boolean(currentUser),
      initialData: [],
      silentError: true,
      buildQuery: () =>
        query(
          collectionGroup(db, 'bookings'),
          where('userId', '==', uid),
          limit(50)
        ),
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

  const isPreviewMode = !classesLoading && remoteClasses.length === 0;

  const classes = useMemo<GroupClassDoc[]>(() => {
    if (remoteClasses.length > 0) return remoteClasses;
    if (classesLoading || includeInactive) return [];
    return buildDefaultWeeklyClasses().map((item) => ({
      id: item.classId,
      ...item,
    }));
  }, [remoteClasses, classesLoading, includeInactive]);

  const bookingByClassId = useMemo(() => {
    const map = new Map<string, ClassBookingDoc>();
    for (const b of myBookings) {
      map.set(b.classId, b);
    }
    return map;
  }, [myBookings]);

  const occupancyMeta = useMemo(
    () => getOccupancyStatusMeta(occupancy.currentCount, occupancy.maxCapacity),
    [occupancy.currentCount, occupancy.maxCapacity]
  );

  const handleEnroll = async (classItem: GroupClassDoc): Promise<boolean> => {
    setActionError('');
    if (!currentUser) {
      setActionError('Grup dersine kayıt olmak için giriş yapmalısınız.');
      return false;
    }
    if (isPreviewMode) {
      setActionError(
        'Bu örnek ders henüz yönetici tarafından aktif takvime eklenmedi.'
      );
      return false;
    }
    setBusyClassId(classItem.id);
    try {
      const memberName =
        currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye';
      await enrollInGroupClass(classItem, currentUser, memberName);
      return true;
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Grup dersine kayıt yapılırken bir hata oluştu.'
      );
      return false;
    } finally {
      setBusyClassId(null);
    }
  };

  const handleCancelBooking = async (
    classItem: GroupClassDoc
  ): Promise<boolean> => {
    setActionError('');
    if (!currentUser) return false;
    setBusyClassId(classItem.id);
    try {
      await cancelGroupClassBooking(classItem, currentUser.uid);
      return true;
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Rezervasyon iptal edilirken bir hata oluştu.'
      );
      return false;
    } finally {
      setBusyClassId(null);
    }
  };

  return {
    occupancy,
    occupancyLoaded,
    occupancyMeta,
    classes,
    remoteClasses,
    isPreviewMode,
    classesLoading,
    myBookings,
    bookingsLoading,
    bookingByClassId,
    busyClassId,
    actionError,
    handleEnroll,
    handleCancelBooking,
  };
}
