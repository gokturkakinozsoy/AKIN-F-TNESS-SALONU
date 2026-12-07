import type { MuscleGroup, RoutineCategory } from '../types/fitness';

export type OfflineMutationCollection = 'workoutLogs' | 'weightLogs';
export type OfflineMutationAction = 'create' | 'delete';

export interface OfflineWorkoutCreatePayload {
  routineId?: string;
  routineTitle: string;
  category: RoutineCategory;
  muscleGroup?: MuscleGroup;
  completedSets: number;
  weightKg: number;
  durationMin: number;
  performedDate: string;
  notes?: string;
}

export interface OfflineWeightCreatePayload {
  weightKg: number;
  bodyFatPct?: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  recordedDate: string;
  notes?: string;
}

export type OfflineMutationItem =
  | {
      id: string;
      userId: string;
      collection: 'workoutLogs';
      action: 'create';
      docId: string;
      payload: OfflineWorkoutCreatePayload;
      queuedAt: number;
      attempts: number;
      lastError?: string;
    }
  | {
      id: string;
      userId: string;
      collection: 'workoutLogs';
      action: 'delete';
      docId: string;
      queuedAt: number;
      attempts: number;
      lastError?: string;
    }
  | {
      id: string;
      userId: string;
      collection: 'weightLogs';
      action: 'create';
      docId: string;
      payload: OfflineWeightCreatePayload;
      queuedAt: number;
      attempts: number;
      lastError?: string;
    }
  | {
      id: string;
      userId: string;
      collection: 'weightLogs';
      action: 'delete';
      docId: string;
      queuedAt: number;
      attempts: number;
      lastError?: string;
    };

export interface OfflineQueueFlushResult {
  syncedCount: number;
  remainingCount: number;
  failedCount: number;
}

export const OFFLINE_IDB_NAME = 'akin_fitness_offline_db';
export const OFFLINE_IDB_VERSION = 1;
export const OFFLINE_IDB_STORE = 'mutations';

const LEGACY_WORKOUT_STORAGE_PREFIX = 'akin_offline_workout_queue_';
const FALLBACK_STORAGE_PREFIX = 'akin_offline_mutation_queue_';
const QUEUE_CHANGED_EVENT = 'akin-offline-queue-changed';

const memoryCacheByUser = new Map<string, OfflineMutationItem[]>();
const subscribersByUser = new Map<string, Set<(items: OfflineMutationItem[]) => void>>();
const inFlightFlushes = new Map<string, Promise<OfflineQueueFlushResult>>();
const migratedLegacyUsers = new Set<string>();

let dbPromise: Promise<IDBDatabase> | null = null;

function getIndexedDbFactory(): IDBFactory | undefined {
  if (typeof window !== 'undefined' && window.indexedDB) {
    return window.indexedDB;
  }
  if (
    typeof globalThis !== 'undefined' &&
    (globalThis as { indexedDB?: IDBFactory }).indexedDB
  ) {
    return (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  }
  return undefined;
}

export function isLikelyOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (err && typeof err === 'object') {
    const code = (err as { code?: unknown }).code;
    const msg = (err as { message?: unknown }).message;
    if (code === 'unavailable') return true;
    if (
      typeof msg === 'string' &&
      /offline|network|failed to fetch|unavailable/i.test(msg)
    ) {
      return true;
    }
  }
  return false;
}

function makeMutationId(
  collection: OfflineMutationCollection,
  action: OfflineMutationAction,
  docId: string
): string {
  return `${collection}:${action}:${docId}`;
}

function sortMutationsFifo(items: OfflineMutationItem[]): OfflineMutationItem[] {
  return [...items].sort((a, b) => a.queuedAt - b.queuedAt);
}

function isValidMutationItem(item: unknown): item is OfflineMutationItem {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Partial<OfflineMutationItem>;
  return (
    typeof rec.id === 'string' &&
    typeof rec.userId === 'string' &&
    (rec.collection === 'workoutLogs' || rec.collection === 'weightLogs') &&
    (rec.action === 'create' || rec.action === 'delete') &&
    typeof rec.docId === 'string' &&
    typeof rec.queuedAt === 'number'
  );
}

function notifyUserSubscribers(uid: string, items: OfflineMutationItem[]): void {
  const sorted = sortMutationsFifo(items);
  memoryCacheByUser.set(uid, sorted);
  const subs = subscribersByUser.get(uid);
  if (subs) {
    for (const cb of subs) {
      try {
        cb(sorted);
      } catch {
        // Ignore subscriber callback failures
      }
    }
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(QUEUE_CHANGED_EVENT, {
          detail: { uid, count: sorted.length },
        })
      );
    } catch {
      // Ignore environments without CustomEvent
    }
  }
}

function readFallbackStorage(uid: string): OfflineMutationItem[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${FALLBACK_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortMutationsFifo(parsed.filter(isValidMutationItem));
  } catch {
    return [];
  }
}

function writeFallbackStorage(uid: string, items: OfflineMutationItem[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const key = `${FALLBACK_STORAGE_PREFIX}${uid}`;
    if (items.length === 0) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(sortMutationsFifo(items)));
    }
  } catch {
    // Storage quota or private mode
  }
}

function readAndClearLegacyLocalWorkoutItems(
  uid: string
): OfflineMutationItem[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const legacyKey = `${LEGACY_WORKOUT_STORAGE_PREFIX}${uid}`;
    const raw = window.localStorage.getItem(legacyKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    window.localStorage.removeItem(legacyKey);
    if (!Array.isArray(parsed)) return [];

    const migrated: OfflineMutationItem[] = [];
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof entry.id === 'string' &&
        typeof entry.routineTitle === 'string'
      ) {
        migrated.push({
          id: makeMutationId('workoutLogs', 'create', entry.id),
          userId: uid,
          collection: 'workoutLogs',
          action: 'create',
          docId: entry.id,
          payload: {
            routineId: entry.routineId,
            routineTitle: entry.routineTitle,
            category: entry.category || 'Kuvvet',
            muscleGroup: entry.muscleGroup,
            completedSets: Number(entry.completedSets) || 1,
            weightKg: Number(entry.weightKg) || 0,
            durationMin: Number(entry.durationMin) || 1,
            performedDate: String(entry.performedDate || ''),
            notes: entry.notes,
          },
          queuedAt: Number(entry.queuedAt) || Date.now(),
          attempts: 0,
        });
      }
    }
    return migrated;
  } catch {
    return [];
  }
}

async function openOfflineDb(): Promise<IDBDatabase | null> {
  const idb = getIndexedDbFactory();
  if (!idb) return null;

  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const req = idb.open(OFFLINE_IDB_NAME, OFFLINE_IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(OFFLINE_IDB_STORE)) {
          const store = db.createObjectStore(OFFLINE_IDB_STORE, {
            keyPath: 'id',
          });
          store.createIndex('userId', 'userId', { unique: false });
          store.createIndex('collection', 'collection', { unique: false });
          store.createIndex('queuedAt', 'queuedAt', { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error('IndexedDB open failed'));
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });

  try {
    return await dbPromise;
  } catch {
    dbPromise = null;
    return null;
  }
}

async function idbGetUserMutations(
  db: IDBDatabase,
  uid: string
): Promise<OfflineMutationItem[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OFFLINE_IDB_STORE, 'readonly');
    const store = tx.objectStore(OFFLINE_IDB_STORE);
    const index = store.index('userId');
    const req = index.getAll(IDBKeyRange.only(uid));
    req.onsuccess = () => {
      const rows = Array.isArray(req.result)
        ? req.result.filter(isValidMutationItem)
        : [];
      resolve(sortMutationsFifo(rows));
    };
    req.onerror = () => reject(req.error || new Error('IDB read failed'));
  });
}

async function idbPutMutation(
  db: IDBDatabase,
  item: OfflineMutationItem
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
    const store = tx.objectStore(OFFLINE_IDB_STORE);
    store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IDB put failed'));
    tx.onabort = () => reject(tx.error || new Error('IDB put aborted'));
  });
}

async function idbDeleteMutation(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
    const store = tx.objectStore(OFFLINE_IDB_STORE);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IDB delete failed'));
    tx.onabort = () => reject(tx.error || new Error('IDB delete aborted'));
  });
}

export function getCachedOfflineMutations(uid: string): OfflineMutationItem[] {
  if (!uid) return [];
  return memoryCacheByUser.get(uid) ?? readFallbackStorage(uid);
}

export function subscribeOfflineMutations(
  uid: string,
  callback: (items: OfflineMutationItem[]) => void
): () => void {
  if (!uid) return () => {};
  let set = subscribersByUser.get(uid);
  if (!set) {
    set = new Set();
    subscribersByUser.set(uid, set);
  }
  set.add(callback);

  // Hydrate immediately from IndexedDB on first subscribe
  void listOfflineMutations(uid).then((items) => {
    callback(items);
  });

  return () => {
    const current = subscribersByUser.get(uid);
    if (current) {
      current.delete(callback);
      if (current.size === 0) {
        subscribersByUser.delete(uid);
      }
    }
  };
}

export async function listOfflineMutations(
  uid: string
): Promise<OfflineMutationItem[]> {
  if (!uid) return [];
  const db = await openOfflineDb();

  if (db) {
    try {
      let items = await idbGetUserMutations(db, uid);

      if (!migratedLegacyUsers.has(uid)) {
        migratedLegacyUsers.add(uid);
        const legacyItems = readAndClearLegacyLocalWorkoutItems(uid);
        const fallbackItems = readFallbackStorage(uid);
        const toMigrate = [...legacyItems, ...fallbackItems];
        if (toMigrate.length > 0) {
          const existingIds = new Set(items.map((x) => x.id));
          for (const item of toMigrate) {
            if (!existingIds.has(item.id)) {
              await idbPutMutation(db, item);
              items.push(item);
              existingIds.add(item.id);
            }
          }
          writeFallbackStorage(uid, []);
          items = sortMutationsFifo(items);
        }
      }

      memoryCacheByUser.set(uid, items);
      return items;
    } catch {
      // Fallback below if IDB read fails
    }
  }

  const fallback = readFallbackStorage(uid);
  const legacy = readAndClearLegacyLocalWorkoutItems(uid);
  const merged = [...fallback];
  const ids = new Set(merged.map((x) => x.id));
  for (const item of legacy) {
    if (!ids.has(item.id)) {
      merged.push(item);
      ids.add(item.id);
    }
  }
  const sorted = sortMutationsFifo(merged);
  if (legacy.length > 0) {
    writeFallbackStorage(uid, sorted);
  }
  memoryCacheByUser.set(uid, sorted);
  return sorted;
}

async function persistMutation(item: OfflineMutationItem): Promise<OfflineMutationItem[]> {
  const current = await listOfflineMutations(item.userId);
  const next = sortMutationsFifo([
    ...current.filter((x) => x.id !== item.id),
    item,
  ]);
  notifyUserSubscribers(item.userId, next);

  const db = await openOfflineDb();
  if (db) {
    try {
      await idbPutMutation(db, item);
      return next;
    } catch {
      // Fallback below
    }
  }

  writeFallbackStorage(item.userId, next);
  return next;
}

export async function removeOfflineMutation(
  uid: string,
  mutationId: string
): Promise<OfflineMutationItem[]> {
  if (!uid) return [];
  const current = await listOfflineMutations(uid);
  const next = current.filter((x) => x.id !== mutationId);
  notifyUserSubscribers(uid, next);

  const db = await openOfflineDb();
  if (db) {
    try {
      await idbDeleteMutation(db, mutationId);
      return next;
    } catch {
      // Fallback below
    }
  }

  writeFallbackStorage(uid, next);
  return next;
}

export async function enqueueOfflineWorkoutCreate(
  uid: string,
  docId: string,
  payload: OfflineWorkoutCreatePayload,
  queuedAt = Date.now()
): Promise<OfflineMutationItem[]> {
  return persistMutation({
    id: makeMutationId('workoutLogs', 'create', docId),
    userId: uid,
    collection: 'workoutLogs',
    action: 'create',
    docId,
    payload,
    queuedAt,
    attempts: 0,
  });
}

export async function enqueueOfflineWeightCreate(
  uid: string,
  docId: string,
  payload: OfflineWeightCreatePayload,
  queuedAt = Date.now()
): Promise<OfflineMutationItem[]> {
  return persistMutation({
    id: makeMutationId('weightLogs', 'create', docId),
    userId: uid,
    collection: 'weightLogs',
    action: 'create',
    docId,
    payload,
    queuedAt,
    attempts: 0,
  });
}

export async function enqueueOfflineDelete(
  uid: string,
  collection: OfflineMutationCollection,
  docId: string
): Promise<{ items: OfflineMutationItem[]; collapsedLocalCreate: boolean }> {
  const current = await listOfflineMutations(uid);
  const pendingCreateId = makeMutationId(collection, 'create', docId);
  const hasPendingCreate = current.some((x) => x.id === pendingCreateId);

  if (hasPendingCreate) {
    const items = await removeOfflineMutation(uid, pendingCreateId);
    return { items, collapsedLocalCreate: true };
  }

  const items = await persistMutation({
    id: makeMutationId(collection, 'delete', docId),
    userId: uid,
    collection,
    action: 'delete',
    docId,
    queuedAt: Date.now(),
    attempts: 0,
  });
  return { items, collapsedLocalCreate: false };
}

export async function flushOfflineMutationQueue(
  uid: string,
  executor: (item: OfflineMutationItem) => Promise<void>,
  options?: {
    isOnline?: () => boolean;
    maxAttempts?: number;
  }
): Promise<OfflineQueueFlushResult> {
  if (!uid) {
    return { syncedCount: 0, remainingCount: 0, failedCount: 0 };
  }

  const inFlight = inFlightFlushes.get(uid);
  if (inFlight) {
    return inFlight;
  }

  const run = (async (): Promise<OfflineQueueFlushResult> => {
    const online =
      options?.isOnline !== undefined
        ? options.isOnline()
        : typeof navigator === 'undefined' || navigator.onLine;

    const pending = await listOfflineMutations(uid);
    if (!online || pending.length === 0) {
      return {
        syncedCount: 0,
        remainingCount: pending.length,
        failedCount: 0,
      };
    }

    const maxAttempts = options?.maxAttempts ?? 5;
    let syncedCount = 0;
    let failedCount = 0;

    for (const item of pending) {
      if (item.attempts >= maxAttempts) {
        failedCount += 1;
        continue;
      }
      try {
        await executor(item);
        await removeOfflineMutation(uid, item.id);
        syncedCount += 1;
      } catch (err) {
        if (isLikelyOfflineError(err)) {
          break;
        }
        failedCount += 1;
        await persistMutation({
          ...item,
          attempts: item.attempts + 1,
          lastError: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const remaining = await listOfflineMutations(uid);
    return {
      syncedCount,
      remainingCount: remaining.length,
      failedCount,
    };
  })();

  inFlightFlushes.set(uid, run);
  try {
    return await run;
  } finally {
    inFlightFlushes.delete(uid);
  }
}

export async function resetOfflineMutationQueueForTests(
  uid?: string
): Promise<void> {
  inFlightFlushes.clear();
  if (uid) {
    memoryCacheByUser.delete(uid);
    migratedLegacyUsers.delete(uid);
    writeFallbackStorage(uid, []);
  } else {
    memoryCacheByUser.clear();
    migratedLegacyUsers.clear();
  }

  const db = await openOfflineDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
        const store = tx.objectStore(OFFLINE_IDB_STORE);
        if (uid) {
          const index = store.index('userId');
          const req = index.getAllKeys(IDBKeyRange.only(uid));
          req.onsuccess = () => {
            for (const key of req.result || []) {
              store.delete(key);
            }
          };
        } else {
          store.clear();
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IDB clear failed'));
      });
    } catch {
      // Ignore cleanup errors
    }
  }
}
