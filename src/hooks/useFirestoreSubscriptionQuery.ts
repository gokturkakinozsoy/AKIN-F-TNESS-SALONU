import { useEffect, useRef, useState } from 'react';
import {
  onSnapshot,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type FirestoreError,
  type Query,
  type QuerySnapshot,
} from 'firebase/firestore';
import {
  hashKey,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { handleFirestoreError, OperationType } from '../firebase';

export interface FirestoreSubscriptionResult<T> {
  data: T;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

export interface UseFirestoreSubscriptionQueryOptions<T> {
  queryKey: QueryKey;
  initialData: T;
  enabled?: boolean;
  /**
   * Firestore onSnapshot dinleyicisini kurup unsubscribe fonksiyonu döndürür.
   * Her snapshot geldiğinde `onNext(value)` çağrılmalıdır.
   */
  subscribe: (handlers: {
    onNext: (value: T) => void;
    onError: (err: FirestoreError | Error) => void;
  }) => () => void;
  resetOnDisable?: boolean;
}

interface SharedSubscriptionEntry {
  queryKey: QueryKey;
  refCount: number;
  isLoading: boolean;
  error: FirestoreError | Error | null;
  unsubscribe: () => void;
  listeners: Set<() => void>;
}

const subscriptionRegistry = new WeakMap<
  QueryClient,
  Map<string, SharedSubscriptionEntry>
>();

function getClientRegistry(
  qc: QueryClient
): Map<string, SharedSubscriptionEntry> {
  let map = subscriptionRegistry.get(qc);
  if (!map) {
    map = new Map<string, SharedSubscriptionEntry>();
    subscriptionRegistry.set(qc, map);
  }
  return map;
}

export function getActiveFirestoreSubscriptionCount(qc: QueryClient): number {
  return subscriptionRegistry.get(qc)?.size ?? 0;
}

/**
 * Gerçek zamanlı Firestore `onSnapshot` akışlarını TanStack React Query önbelleği
 * (`queryClient.setQueryData`) ile tek bir standart yaşam döngüsünde birleştirir.
 * Aynı `queryKey` için birden fazla bileşen abone olduğunda tek `onSnapshot`
 * dinleyicisi paylaşılır ve tüm aboneler aynı önbellek/durum akışını okur.
 */
export function useFirestoreSubscriptionQuery<T>({
  queryKey,
  initialData,
  enabled = true,
  subscribe,
  resetOnDisable = true,
}: UseFirestoreSubscriptionQueryOptions<T>): FirestoreSubscriptionResult<T> {
  const qc = useQueryClient();
  const keyHash = hashKey(queryKey);

  const initialEntry = enabled ? getClientRegistry(qc).get(keyHash) : undefined;
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    enabled ? (initialEntry ? initialEntry.isLoading : true) : false
  );
  const [error, setError] = useState<FirestoreError | Error | null>(() =>
    enabled && initialEntry ? initialEntry.error : null
  );

  const queryKeyRef = useRef(queryKey);
  queryKeyRef.current = queryKey;

  const initialDataRef = useRef(initialData);
  initialDataRef.current = initialData;

  const subscribeRef = useRef(subscribe);
  subscribeRef.current = subscribe;

  const { data } = useQuery<T>({
    queryKey,
    queryFn: async () => initialDataRef.current,
    enabled: false,
    initialData,
  });

  useEffect(() => {
    const map = getClientRegistry(qc);

    if (!enabled) {
      if (resetOnDisable && !map.has(keyHash)) {
        qc.setQueryData(queryKeyRef.current, initialDataRef.current);
      }
      setIsLoading(false);
      setError(null);
      return;
    }

    let entry = map.get(keyHash);
    const isNewEntry = !entry;

    if (!entry) {
      entry = {
        queryKey: queryKeyRef.current,
        refCount: 0,
        isLoading: true,
        error: null,
        unsubscribe: () => {},
        listeners: new Set(),
      };
      map.set(keyHash, entry);
    }

    const activeEntry = entry;
    const syncLocalState = () => {
      setIsLoading(activeEntry.isLoading);
      setError(activeEntry.error);
    };

    activeEntry.refCount += 1;
    activeEntry.listeners.add(syncLocalState);
    syncLocalState();

    let isEntryActive = true;
    if (isNewEntry) {
      try {
        const rawUnsubscribe = subscribeRef.current({
          onNext: (value) => {
            if (!isEntryActive) return;
            qc.setQueryData(activeEntry.queryKey, value);
            activeEntry.isLoading = false;
            activeEntry.error = null;
            activeEntry.listeners.forEach((listener) => listener());
          },
          onError: (err) => {
            if (!isEntryActive) return;
            activeEntry.error = err;
            activeEntry.isLoading = false;
            activeEntry.listeners.forEach((listener) => listener());
          },
        });
        activeEntry.unsubscribe = () => {
          isEntryActive = false;
          rawUnsubscribe();
        };
      } catch (err) {
        const normalizedErr =
          err instanceof Error ? err : new Error(String(err));
        activeEntry.error = normalizedErr;
        activeEntry.isLoading = false;
        activeEntry.listeners.forEach((listener) => listener());
      }
    }

    return () => {
      activeEntry.listeners.delete(syncLocalState);
      activeEntry.refCount -= 1;
      if (activeEntry.refCount <= 0) {
        map.delete(keyHash);
        activeEntry.unsubscribe();
      }
    };
  }, [enabled, keyHash, qc, resetOnDisable]);

  return {
    data: data ?? initialData,
    isLoading,
    error,
  };
}

export interface UseFirestoreCollectionQueryOptions<T> {
  queryKey: QueryKey;
  firestorePath: string;
  buildQuery: () => Query<DocumentData>;
  mapSnapshot: (snapshot: QuerySnapshot<DocumentData>) => T[];
  enabled?: boolean;
  initialData?: T[];
  silentError?: boolean;
  resetOnDisable?: boolean;
}

export function useFirestoreCollectionQuery<T>({
  queryKey,
  firestorePath,
  buildQuery,
  mapSnapshot,
  enabled = true,
  initialData = [],
  silentError = false,
  resetOnDisable = true,
}: UseFirestoreCollectionQueryOptions<T>): FirestoreSubscriptionResult<T[]> {
  const buildQueryRef = useRef(buildQuery);
  buildQueryRef.current = buildQuery;
  const mapSnapshotRef = useRef(mapSnapshot);
  mapSnapshotRef.current = mapSnapshot;

  return useFirestoreSubscriptionQuery<T[]>({
    queryKey,
    initialData,
    enabled,
    resetOnDisable,
    subscribe: ({ onNext, onError }) => {
      const q = buildQueryRef.current();
      return onSnapshot(
        q,
        (snapshot) => {
          onNext(mapSnapshotRef.current(snapshot));
        },
        (err) => {
          onError(err);
          if (!silentError) {
            handleFirestoreError(err, OperationType.LIST, firestorePath);
          }
        }
      );
    },
  });
}

export interface UseFirestoreDocumentQueryOptions<T> {
  queryKey: QueryKey;
  firestorePath: string;
  buildRef: () => DocumentReference<DocumentData>;
  mapSnapshot: (snapshot: DocumentSnapshot<DocumentData>) => T;
  initialData: T;
  enabled?: boolean;
  silentError?: boolean;
  resetOnDisable?: boolean;
}

export function useFirestoreDocumentQuery<T>({
  queryKey,
  firestorePath,
  buildRef,
  mapSnapshot,
  initialData,
  enabled = true,
  silentError = false,
  resetOnDisable = true,
}: UseFirestoreDocumentQueryOptions<T>): FirestoreSubscriptionResult<T> {
  const buildRefFn = useRef(buildRef);
  buildRefFn.current = buildRef;
  const mapSnapshotRef = useRef(mapSnapshot);
  mapSnapshotRef.current = mapSnapshot;

  return useFirestoreSubscriptionQuery<T>({
    queryKey,
    initialData,
    enabled,
    resetOnDisable,
    subscribe: ({ onNext, onError }) => {
      const docRef = buildRefFn.current();
      return onSnapshot(
        docRef,
        (docSnap) => {
          onNext(mapSnapshotRef.current(docSnap));
        },
        (err) => {
          onError(err);
          if (!silentError) {
            handleFirestoreError(err, OperationType.GET, firestorePath);
          }
        }
      );
    },
  });
}
