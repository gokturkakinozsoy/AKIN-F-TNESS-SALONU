import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockOnSnapshot = vi.fn();
const mockHandleFirestoreError = vi.fn();

vi.mock('firebase/firestore', () => ({
  onSnapshot: (...args: unknown[]) => mockOnSnapshot(...args),
}));

vi.mock('../../src/firebase', () => ({
  handleFirestoreError: (...args: unknown[]) => mockHandleFirestoreError(...args),
  OperationType: {
    LIST: 'list',
    GET: 'get',
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    WRITE: 'write',
  },
}));

import {
  getActiveFirestoreSubscriptionCount,
  useFirestoreCollectionQuery,
  useFirestoreDocumentQuery,
  useFirestoreSubscriptionQuery,
} from '../../src/hooks/useFirestoreSubscriptionQuery';

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 60_000,
      },
    },
  });
}

describe('useFirestoreSubscriptionQuery & React Query Sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('writes live snapshot updates to queryClient.setQueryData and clears loading state', () => {
    const qc = createTestClient();
    const unsubMock = vi.fn();
    let emitNext: ((val: string[]) => void) | null = null;

    function Subscriber() {
      const { data, isLoading } = useFirestoreSubscriptionQuery<string[]>({
        queryKey: ['items', 'u1'],
        initialData: [],
        subscribe: ({ onNext }) => {
          emitNext = onNext;
          return unsubMock;
        },
      });
      return (
        <div>
          <span data-testid="loading">{String(isLoading)}</span>
          <span data-testid="items">{data.join(',')}</span>
        </div>
      );
    }

    const { unmount } = render(
      <QueryClientProvider client={qc}>
        <Subscriber />
      </QueryClientProvider>
    );

    expect(screen.getByTestId('loading')).toHaveTextContent('true');
    expect(screen.getByTestId('items')).toHaveTextContent('');
    expect(getActiveFirestoreSubscriptionCount(qc)).toBe(1);

    act(() => {
      emitNext?.(['Bench Press', 'Squat']);
    });

    expect(screen.getByTestId('loading')).toHaveTextContent('false');
    expect(screen.getByTestId('items')).toHaveTextContent('Bench Press,Squat');
    expect(qc.getQueryData(['items', 'u1'])).toEqual(['Bench Press', 'Squat']);

    unmount();
    expect(unsubMock).toHaveBeenCalledTimes(1);
    expect(getActiveFirestoreSubscriptionCount(qc)).toBe(0);
  });

  it('deduplicates listeners when multiple subscribers share the same queryKey', () => {
    const qc = createTestClient();
    const unsubMock = vi.fn();
    const subscribeSpy = vi.fn();
    let emitNext: ((count: number) => void) | null = null;

    function OccupancyReader({ id }: { id: string }) {
      const { data, isLoading } = useFirestoreSubscriptionQuery<{ count: number }>({
        queryKey: ['gymOccupancy'],
        initialData: { count: 0 },
        subscribe: ({ onNext }) => {
          subscribeSpy();
          emitNext = (count) => onNext({ count });
          return unsubMock;
        },
      });
      return (
        <div data-testid={`reader-${id}`}>
          {String(isLoading)}:{data.count}
        </div>
      );
    }

    const view = render(
      <QueryClientProvider client={qc}>
        <OccupancyReader id="a" />
        <OccupancyReader id="b" />
      </QueryClientProvider>
    );

    expect(subscribeSpy).toHaveBeenCalledTimes(1);
    expect(getActiveFirestoreSubscriptionCount(qc)).toBe(1);

    act(() => {
      emitNext?.(42);
    });

    expect(screen.getByTestId('reader-a')).toHaveTextContent('false:42');
    expect(screen.getByTestId('reader-b')).toHaveTextContent('false:42');

    // Unmounting one consumer keeps the shared listener active
    view.rerender(
      <QueryClientProvider client={qc}>
        <OccupancyReader id="b" />
      </QueryClientProvider>
    );
    expect(unsubMock).not.toHaveBeenCalled();
    expect(getActiveFirestoreSubscriptionCount(qc)).toBe(1);

    // Unmounting the last consumer tears down the listener
    view.unmount();
    expect(unsubMock).toHaveBeenCalledTimes(1);
    expect(getActiveFirestoreSubscriptionCount(qc)).toBe(0);
  });

  it('resets cache when disabled only if no other active subscriber remains', () => {
    const qc = createTestClient();
    const unsubMock = vi.fn();
    let emitNext: ((items: string[]) => void) | null = null;

    function ToggleConsumer({
      id,
      enabled,
    }: {
      id: string;
      enabled: boolean;
    }) {
      const { data } = useFirestoreSubscriptionQuery<string[]>({
        queryKey: ['sharedList'],
        initialData: [],
        enabled,
        subscribe: ({ onNext }) => {
          emitNext = onNext;
          return unsubMock;
        },
      });
      return <span data-testid={`list-${id}`}>{data.join('|')}</span>;
    }

    const view = render(
      <QueryClientProvider client={qc}>
        <ToggleConsumer id="1" enabled={true} />
        <ToggleConsumer id="2" enabled={true} />
      </QueryClientProvider>
    );

    act(() => {
      emitNext?.(['A', 'B']);
    });
    expect(qc.getQueryData(['sharedList'])).toEqual(['A', 'B']);

    // Disabling consumer 1 does NOT wipe cache while consumer 2 is active
    view.rerender(
      <QueryClientProvider client={qc}>
        <ToggleConsumer id="1" enabled={false} />
        <ToggleConsumer id="2" enabled={true} />
      </QueryClientProvider>
    );
    expect(qc.getQueryData(['sharedList'])).toEqual(['A', 'B']);
    expect(unsubMock).not.toHaveBeenCalled();

    // Disabling consumer 2 unsubscribes and resets cache to initialData
    view.rerender(
      <QueryClientProvider client={qc}>
        <ToggleConsumer id="1" enabled={false} />
        <ToggleConsumer id="2" enabled={false} />
      </QueryClientProvider>
    );
    expect(unsubMock).toHaveBeenCalledTimes(1);
    expect(qc.getQueryData(['sharedList'])).toEqual([]);
  });

  it('supports collection and document snapshot adapters with error reporting', () => {
    const qc = createTestClient();
    const unsubCol = vi.fn();
    const unsubDoc = vi.fn();

    mockOnSnapshot.mockImplementation(
      (
        target: { kind: string },
        onSnap: (snap: unknown) => void,
        onErr: (err: Error) => void
      ) => {
        if (target.kind === 'col') {
          onSnap({ docs: [{ id: '1', name: 'Rowing' }] });
          return unsubCol;
        }
        onErr(new Error('permission-denied'));
        return unsubDoc;
      }
    );

    function AdapterHarness() {
      const col = useFirestoreCollectionQuery<{ id: string; name: string }>({
        queryKey: ['colTest'],
        firestorePath: 'routines',
        buildQuery: () => ({ kind: 'col' }) as never,
        mapSnapshot: (snap) =>
          (snap as unknown as { docs: Array<{ id: string; name: string }> }).docs,
      });
      const docRes = useFirestoreDocumentQuery<string | null>({
        queryKey: ['docTest'],
        firestorePath: 'users/u1',
        initialData: null,
        buildRef: () => ({ kind: 'doc' }) as never,
        mapSnapshot: () => 'ok',
      });
      return (
        <div>
          <span data-testid="col">{col.data[0]?.name}</span>
          <span data-testid="doc-err">{docRes.error?.message || ''}</span>
        </div>
      );
    }

    render(
      <QueryClientProvider client={qc}>
        <AdapterHarness />
      </QueryClientProvider>
    );

    expect(screen.getByTestId('col')).toHaveTextContent('Rowing');
    expect(screen.getByTestId('doc-err')).toHaveTextContent('permission-denied');
    expect(mockHandleFirestoreError).toHaveBeenCalledTimes(1);
  });
});
