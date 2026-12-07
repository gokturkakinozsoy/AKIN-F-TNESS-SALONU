import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Dumbbell } from 'lucide-react';
import {
  enqueueOfflineWorkoutLog,
  listOfflineWorkoutQueue,
  removeOfflineWorkoutLog,
} from '../../src/utils/offlineWorkoutQueue';
import {
  injectRouteSeoIntoHtml,
  resolveRouteSeoMeta,
} from '../../shared/seo/routeMeta';
import i18n, { setAppLanguage } from '../../src/i18n';
import {
  EmptyStateCard,
  LoadingSkeleton,
} from '../../src/components/common/StateFeedback';

describe('Offline Workout Queue, SEO Metadata, i18n & StateFeedback', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    window.localStorage.clear();
    setAppLanguage('tr');
  });

  it('persists, lists, and removes offline workout queue items per user', () => {
    const uid = 'member_offline_1';
    expect(listOfflineWorkoutQueue(uid)).toEqual([]);

    enqueueOfflineWorkoutLog({
      id: 'log_101',
      userId: uid,
      routineTitle: 'Bench Press & Göğüs',
      category: 'Kuvvet',
      muscleGroup: 'Göğüs',
      completedSets: 4,
      weightKg: 60,
      durationMin: 35,
      performedDate: '2026-06-15',
      queuedAt: 1700000000000,
    });

    const listed = listOfflineWorkoutQueue(uid);
    expect(listed).toHaveLength(1);
    expect(listed[0].routineTitle).toBe('Bench Press & Göğüs');
    expect(listOfflineWorkoutQueue('other_user')).toEqual([]);

    const afterRemove = removeOfflineWorkoutLog(uid, 'log_101');
    expect(afterRemove).toHaveLength(0);
    expect(listOfflineWorkoutQueue(uid)).toHaveLength(0);
  });

  it('resolves public indexable vs private noindex SEO metadata and injects into HTML', () => {
    const exploreMeta = resolveRouteSeoMeta('/kesfet', 'tr');
    expect(exploreMeta.robots).toBe('index, follow');
    expect(exploreMeta.title).toContain('Keşfet');

    const routineMeta = resolveRouteSeoMeta('/rutin/demo-42', 'en');
    expect(routineMeta.ogType).toBe('article');
    expect(routineMeta.title).toContain('Workout Routine Details');

    const adminMeta = resolveRouteSeoMeta('/yonetim', 'tr');
    expect(adminMeta.robots).toBe('noindex, nofollow');

    const sampleHtml = `<html><head><title>Old</title><meta name="description" content="old" /><meta name="robots" content="index, follow" /><meta property="og:title" content="old" /><meta property="og:description" content="old" /><meta property="og:type" content="website" /><meta property="og:url" content="https://old" /><meta property="og:image" content="/old.png" /><meta property="og:site_name" content="Old" /><meta name="twitter:title" content="old" /><meta name="twitter:description" content="old" /><meta name="twitter:image" content="/old.png" /><link rel="canonical" href="https://old" /></head></html>`;

    const injected = injectRouteSeoIntoHtml(
      sampleHtml,
      '/uyelik',
      'https://akinfitness.com',
      'tr'
    );
    expect(injected).toContain('Üyelik Paketleri ve QR Giriş');
    expect(injected).toContain(
      '<link rel="canonical" href="https://akinfitness.com/uyelik" />'
    );
    expect(injected).toContain('https://akinfitness.com/og-image.png');
  });

  it('switches i18n language cleanly between Turkish and English and persists choice', async () => {
    expect(i18n.t('nav.home')).toBe('Ana Sayfa');
    setAppLanguage('en');
    expect(i18n.t('nav.home')).toBe('Home');
    expect(window.localStorage.getItem('akin_lang')).toBe('en');
    expect(document.documentElement.lang).toBe('en');

    setAppLanguage('tr');
    expect(i18n.t('nav.home')).toBe('Ana Sayfa');
    expect(document.documentElement.lang).toBe('tr');
  });

  it('renders accessible LoadingSkeleton and interactive EmptyStateCard', () => {
    const onAction = () => {
      triggered = true;
    };
    let triggered = false;

    const { rerender } = render(
      <LoadingSkeleton variant="cards" count={3} label="Kartlar yükleniyor" />
    );
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Kartlar yükleniyor')).toBeInTheDocument();

    rerender(
      <EmptyStateCard
        icon={Dumbbell}
        title="Program bulunamadı"
        description="Yeni bir antrenman ekleyin."
        actionLabel="Program Ekle"
        onAction={onAction}
      />
    );

    expect(screen.getByText('Program bulunamadı')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Program Ekle' }));
    expect(triggered).toBe(true);
  });
});
