import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  enqueueOfflineDelete,
  enqueueOfflineWeightCreate,
  enqueueOfflineWorkoutCreate,
  flushOfflineMutationQueue,
  isLikelyOfflineError,
  listOfflineMutations,
  OFFLINE_IDB_NAME,
  OFFLINE_IDB_STORE,
  resetOfflineMutationQueueForTests,
  subscribeOfflineMutations,
  type OfflineMutationItem,
} from '../../src/utils/offlineMutationQueue';

/**
 * Minimal in-memory IDBFactory shim so unit tests exercise the real IndexedDB
 * open/upgrade/index/transaction/cursor paths inside offlineMutationQueue.ts.
 */
function createInMemoryIdbFactory(): IDBFactory {
  const databases = new Map<string, Map<string, Record<string, unknown>>>();

  const makeRequest = <T>(
    run: () => T
  ): {
    result: T | undefined;
    error: DOMException | null;
    onsuccess: ((ev: Event) => void) | null;
    onerror: ((ev: Event) => void) | null;
    onupgradeneeded: ((ev: IDBVersionChangeEvent) => void) | null;
  } => {
    const req: {
      result: T | undefined;
      error: DOMException | null;
      onsuccess: ((ev: Event) => void) | null;
      onerror: ((ev: Event) => void) | null;
      onupgradeneeded: ((ev: IDBVersionChangeEvent) => void) | null;
    } = {
      result: undefined,
      error: null,
      onsuccess: null,
      onerror: null,
      onupgradeneeded: null,
    };

    queueMicrotask(() => {
      try {
        req.result = run();
        req.onsuccess?.(new Event('success'));
      } catch (err) {
        req.error = err as DOMException;
        req.onerror?.(new Event('error'));
      }
    });

    return req;
  };

  return {
    open(name: string) {
      const isNew = !databases.has(name);
      if (!databases.has(name)) {
        databases.set(name, new Map());
      }
      const storeMap = databases.get(name)!;

      const dbObj = {
        objectStoreNames: {
          contains: (storeName: string) =>
            !isNew && storeName === OFFLINE_IDB_STORE,
        },
        onversionchange: null as (() => void) | null,
        onclose: null as (() => void) | null,
        close: () => {},
        createObjectStore: () => ({
          createIndex: () => {},
        }),
        transaction: () => {
          const tx: {
            oncomplete: (() => void) | null;
            onerror: (() => void) | null;
            onabort: (() => void) | null;
            error: DOMException | null;
            objectStore: () => unknown;
          } = {
            oncomplete: null,
            onerror: null,
            onabort: null,
            error: null,
            objectStore: () => ({
              put: (val: Record<string, unknown>) => {
                storeMap.set(String(val.id), structuredClone(val));
                queueMicrotask(() => tx.oncomplete?.());
              },
              delete: (key: string) => {
                storeMap.delete(String(key));
                queueMicrotask(() => tx.oncomplete?.());
              },
              clear: () => {
                storeMap.clear();
                queueMicrotask(() => tx.oncomplete?.());
              },
              index: (indexName: string) => ({
                getAll: (range?: { lower?: unknown }) =>
                  makeRequest(() => {
                    const target = range?.lower;
                    return Array.from(storeMap.values())
                      .filter((row) =>
                        target !== undefined ? row[indexName] === target : true
                      )
                      .map((row) => structuredClone(row));
                  }),
                getAllKeys: (range?: { lower?: unknown }) =>
                  makeRequest(() => {
                    const target = range?.lower;
                    return Array.from(storeMap.values())
                      .filter((row) =>
                        target !== undefined ? row[indexName] === target : true
                      )
                      .map((row) => row.id);
                  }),
              }),
            }),
          };
          return tx;
        },
      };

      const req = {
        result: dbObj,
        error: null,
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
        onupgradeneeded: null as ((ev: IDBVersionChangeEvent) => void) | null,
      };

      queueMicrotask(() => {
        if (isNew) {
          req.onupgradeneeded?.(new Event('upgradeneeded') as IDBVersionChangeEvent);
        }
        req.onsuccess?.(new Event('success'));
      });

      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;
}

describe('IndexedDB Offline Mutation Queue', () => {
  const originalIdb = window.indexedDB;
  const originalKeyRange = globalThis.IDBKeyRange;

  beforeEach(async () => {
    window.localStorage.clear();
    Object.defineProperty(window, 'indexedDB', {
      value: createInMemoryIdbFactory(),
      configurable: true,
    });
    Object.defineProperty(globalThis, 'IDBKeyRange', {
      value: {
        only: (val: unknown) => ({ lower: val, upper: val }),
      },
      configurable: true,
    });
    await resetOfflineMutationQueueForTests();
  });

  afterEach(async () => {
    await resetOfflineMutationQueueForTests();
    Object.defineProperty(window, 'indexedDB', {
      value: originalIdb,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'IDBKeyRange', {
      value: originalKeyRange,
      configurable: true,
    });
  });

  it('persists workout and weight mutations in IndexedDB per user in FIFO order', async () => {
    const uid = 'athlete_1';
    await enqueueOfflineWorkoutCreate(
      uid,
      'log_1',
      {
        routineTitle: 'Göğüs İtiş',
        category: 'Kuvvet',
        muscleGroup: 'Göğüs',
        completedSets: 4,
        weightKg: 80,
        durationMin: 45,
        performedDate: '2026-12-01',
      },
      1000
    );
    await enqueueOfflineWeightCreate(
      uid,
      'wlog_1',
      {
        weightKg: 78.5,
        bodyFatPct: 16.2,
        recordedDate: '2026-12-01',
      },
      2000
    );
    await enqueueOfflineWorkoutCreate(
      'athlete_2',
      'log_other',
      {
        routineTitle: 'Başka Üye',
        category: 'Kardiyo',
        completedSets: 3,
        weightKg: 0,
        durationMin: 25,
        performedDate: '2026-12-01',
      },
      1500
    );

    const items = await listOfflineMutations(uid);
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.docId)).toEqual(['log_1', 'wlog_1']);
    expect(items[0].collection).toBe('workoutLogs');
    expect(items[1].collection).toBe('weightLogs');

    const otherItems = await listOfflineMutations('athlete_2');
    expect(otherItems).toHaveLength(1);
    expect(otherItems[0].docId).toBe('log_other');
  });

  it('collapses deletes against pending local creates and queues remote deletes separately', async () => {
    const uid = 'athlete_collapse';
    await enqueueOfflineWorkoutCreate(uid, 'local_log_1', {
      routineTitle: 'Squat',
      category: 'Kuvvet',
      completedSets: 5,
      weightKg: 110,
      durationMin: 40,
      performedDate: '2026-12-01',
    });

    const localCollapse = await enqueueOfflineDelete(
      uid,
      'workoutLogs',
      'local_log_1'
    );
    expect(localCollapse.collapsedLocalCreate).toBe(true);
    expect(localCollapse.items).toHaveLength(0);

    const remoteDelete = await enqueueOfflineDelete(
      uid,
      'weightLogs',
      'remote_wlog_99'
    );
    expect(remoteDelete.collapsedLocalCreate).toBe(false);
    expect(remoteDelete.items).toHaveLength(1);
    expect(remoteDelete.items[0]).toMatchObject({
      collection: 'weightLogs',
      action: 'delete',
      docId: 'remote_wlog_99',
    });
  });

  it('flushes FIFO with concurrency lock, stops on offline error, and retries non-offline errors safely', async () => {
    const uid = 'athlete_flush';
    await enqueueOfflineWorkoutCreate(
      uid,
      'log_a',
      {
        routineTitle: 'Deadlift',
        category: 'Kuvvet',
        completedSets: 3,
        weightKg: 130,
        durationMin: 35,
        performedDate: '2026-12-01',
      },
      100
    );
    await enqueueOfflineWeightCreate(
      uid,
      'wlog_b',
      {
        weightKg: 81.2,
        recordedDate: '2026-12-01',
      },
      200
    );

    const order: string[] = [];
    const executor = vi.fn(async (item: OfflineMutationItem) => {
      await new Promise((r) => setTimeout(r, 10));
      order.push(item.docId);
      if (item.docId === 'wlog_b') {
        const netErr = new Error('network unavailable');
        (netErr as { code?: string }).code = 'unavailable';
        throw netErr;
      }
    });

    // Two concurrent flushes must share the same in-flight run
    const [res1, res2] = await Promise.all([
      flushOfflineMutationQueue(uid, executor, { isOnline: () => true }),
      flushOfflineMutationQueue(uid, executor, { isOnline: () => true }),
    ]);

    expect(res1).toEqual({ syncedCount: 1, remainingCount: 1, failedCount: 0 });
    expect(res2).toEqual(res1);
    expect(order).toEqual(['log_a', 'wlog_b']);
    expect(executor).toHaveBeenCalledTimes(2);

    // Next flush succeeds for remaining item
    const res3 = await flushOfflineMutationQueue(
      uid,
      async (item) => {
        order.push(`retry:${item.docId}`);
      },
      { isOnline: () => true }
    );
    expect(res3).toEqual({ syncedCount: 1, remainingCount: 0, failedCount: 0 });
    expect(order).toEqual(['log_a', 'wlog_b', 'retry:wlog_b']);
  });

  it('migrates legacy localStorage workout queue entries into IndexedDB cleanly', async () => {
    const uid = 'athlete_legacy';
    window.localStorage.setItem(
      `akin_offline_workout_queue_${uid}`,
      JSON.stringify([
        {
          id: 'legacy_1',
          userId: uid,
          routineTitle: 'Eski Yerel Kayıt',
          category: 'Kardiyo',
          completedSets: 2,
          weightKg: 0,
          durationMin: 20,
          performedDate: '2026-11-30',
          queuedAt: 500,
        },
      ])
    );

    const migrated = await listOfflineMutations(uid);
    expect(migrated).toHaveLength(1);
    expect(migrated[0].docId).toBe('legacy_1');
    expect(
      window.localStorage.getItem(`akin_offline_workout_queue_${uid}`)
    ).toBeNull();
  });

  it('notifies reactive subscribers on enqueue and detects offline errors', async () => {
    expect(isLikelyOfflineError({ code: 'unavailable' })).toBe(true);
    expect(
      isLikelyOfflineError(new Error('Failed to fetch from Firestore'))
    ).toBe(true);

    const uid = 'athlete_sub';
    const counts: number[] = [];
    const unsub = subscribeOfflineMutations(uid, (items) => {
      counts.push(items.length);
    });

    await enqueueOfflineWeightCreate(uid, 'w_sub_1', {
      weightKg: 75,
      recordedDate: '2026-12-01',
    });

    expect(counts[counts.length - 1]).toBe(1);
    expect(OFFLINE_IDB_NAME).toBe('akin_fitness_offline_db');
    unsub();
  });
});
