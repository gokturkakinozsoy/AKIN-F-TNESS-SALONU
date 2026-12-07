import type { MuscleGroup, RoutineCategory } from '../types/fitness';

export interface OfflineWorkoutQueueItem {
  id: string;
  userId: string;
  routineId?: string;
  routineTitle: string;
  category: RoutineCategory;
  muscleGroup?: MuscleGroup;
  completedSets: number;
  weightKg: number;
  durationMin: number;
  performedDate: string;
  notes?: string;
  queuedAt: number;
}

const STORAGE_PREFIX = 'akin_offline_workout_queue_';

function getStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid}`;
}

export function listOfflineWorkoutQueue(uid: string): OfflineWorkoutQueueItem[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OfflineWorkoutQueueItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.userId === 'string' &&
        typeof item.routineTitle === 'string'
    );
  } catch {
    return [];
  }
}

export function saveOfflineWorkoutQueue(
  uid: string,
  items: OfflineWorkoutQueueItem[]
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(getStorageKey(uid));
    } else {
      window.localStorage.setItem(getStorageKey(uid), JSON.stringify(items));
    }
  } catch {
    // Depolama doluysa veya gizli moddaysa sessiz geç
  }
}

export function enqueueOfflineWorkoutLog(
  item: OfflineWorkoutQueueItem
): OfflineWorkoutQueueItem[] {
  const existing = listOfflineWorkoutQueue(item.userId);
  const next = [item, ...existing.filter((x) => x.id !== item.id)];
  saveOfflineWorkoutQueue(item.userId, next);
  return next;
}

export function removeOfflineWorkoutLog(
  uid: string,
  itemId: string
): OfflineWorkoutQueueItem[] {
  const existing = listOfflineWorkoutQueue(uid);
  const next = existing.filter((x) => x.id !== itemId);
  saveOfflineWorkoutQueue(uid, next);
  return next;
}
