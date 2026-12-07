import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getPrefetchHandlers,
  isTargetPrefetched,
  prefetchPath,
  prefetchTarget,
  resetPrefetchCacheForTests,
  resolvePrefetchTarget,
  routeLoaders,
  shouldSkipPrefetch,
} from '../../src/utils/routePrefetch';

describe('Route Prefetching Registry & Helpers', () => {
  beforeEach(() => {
    resetPrefetchCacheForTests();
  });

  it('maps static paths, query/hash URLs, and dynamic /rutin/:id routes to targets', () => {
    expect(resolvePrefetchTarget('explore')).toBe('explore');
    expect(resolvePrefetchTarget('ai-modal')).toBe('ai-modal');
    expect(resolvePrefetchTarget('/kesfet?goal=kas-gelistirme#top')).toBe(
      'explore'
    );
    expect(resolvePrefetchTarget('/rutin/abc-123')).toBe('explore');
    expect(resolvePrefetchTarget('/ders-programi')).toBe('classes');
    expect(resolvePrefetchTarget('/uyelik/')).toBe('membership');
    expect(resolvePrefetchTarget('/on-kayit')).toBe('pre-register');
    expect(resolvePrefetchTarget('/kvkk')).toBe('kvkk');
    expect(resolvePrefetchTarget('/unknown-route')).toBeNull();
    expect(resolvePrefetchTarget('/')).toBeNull();
  });

  it('deduplicates concurrent and repeated prefetches for the same target', async () => {
    const exploreLoader = vi.fn().mockResolvedValue({ default: () => null });

    const first = prefetchTarget('explore', {
      loaders: { explore: exploreLoader },
      connection: null,
    });
    const second = prefetchTarget('explore', {
      loaders: { explore: exploreLoader },
      connection: null,
    });

    expect(first).toBe(second);
    expect(isTargetPrefetched('explore')).toBe(true);
    await first;
    await prefetchPath('/kesfet?sort=most-liked', {
      loaders: { explore: exploreLoader },
      connection: null,
    });

    expect(exploreLoader).toHaveBeenCalledTimes(1);
  });

  it('clears failed cache entries silently so subsequent hover/focus can retry', async () => {
    const flakyLoader = vi
      .fn()
      .mockRejectedValueOnce(new Error('ChunkLoadError'))
      .mockResolvedValueOnce({ default: () => null });

    const firstAttempt = await prefetchTarget('classes', {
      loaders: { classes: flakyLoader },
      connection: null,
    });

    expect(firstAttempt).toBeNull();
    expect(isTargetPrefetched('classes')).toBe(false);

    await prefetchTarget('classes', {
      loaders: { classes: flakyLoader },
      connection: null,
    });

    expect(isTargetPrefetched('classes')).toBe(true);
    expect(flakyLoader).toHaveBeenCalledTimes(2);
  });

  it('skips prefetching on saveData or 2g metered connections', () => {
    expect(shouldSkipPrefetch({ saveData: true, effectiveType: '4g' })).toBe(
      true
    );
    expect(shouldSkipPrefetch({ saveData: false, effectiveType: '2g' })).toBe(
      true
    );
    expect(
      shouldSkipPrefetch({ saveData: false, effectiveType: 'slow-2g' })
    ).toBe(true);
    expect(shouldSkipPrefetch({ saveData: false, effectiveType: '4g' })).toBe(
      false
    );

    const loader = vi.fn().mockResolvedValue({});
    const skipped = prefetchTarget('membership', {
      loaders: { membership: loader },
      connection: { saveData: true },
    });

    expect(skipped).toBeNull();
    expect(loader).not.toHaveBeenCalled();
    expect(isTargetPrefetched('membership')).toBe(false);
  });

  it('provides stable onMouseEnter, onFocus, and onTouchStart handlers', () => {
    const handlers = getPrefetchHandlers('pre-register');
    expect(typeof handlers.onMouseEnter).toBe('function');
    expect(typeof handlers.onFocus).toBe('function');
    expect(typeof handlers.onTouchStart).toBe('function');

    handlers.onMouseEnter();
    expect(isTargetPrefetched('pre-register')).toBe(true);

    // Calling onFocus/onTouchStart after hover remains idempotent
    handlers.onFocus();
    handlers.onTouchStart();
    expect(isTargetPrefetched('pre-register')).toBe(true);
  });

  it('registers loader factories for every lazy route and AI modal chunk', () => {
    const expectedTargets = [
      'login',
      'register',
      'forgot-password',
      'favorites',
      'profile',
      'share-workout',
      'my-workouts',
      'nutrition',
      'explore',
      'pre-register',
      'admin-panel',
      'trainer-panel',
      'membership',
      'classes',
      'kvkk',
      'ai-modal',
    ] as const;

    for (const key of expectedTargets) {
      expect(typeof routeLoaders[key]).toBe('function');
    }
  });
});
