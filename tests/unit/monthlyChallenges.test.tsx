import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import type { User } from 'firebase/auth';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockJoinBatch = vi.fn();
const mockLeaveBatch = vi.fn();
const mockCheerBatch = vi.fn();
const mockSyncBatch = vi.fn();
const mockCreateCustom = vi.fn();

vi.mock('../../src/firebase', () => ({
  auth: {},
  db: {},
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write',
  },
  handleFirestoreError: vi.fn((err) => {
    throw err;
  }),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  doc: vi.fn(() => ({})),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false }),
  orderBy: vi.fn(() => ({})),
  query: vi.fn(() => ({})),
  where: vi.fn(() => ({})),
  onSnapshot: vi.fn(
    (
      _q: unknown,
      onNext: (snap: { forEach: (cb: (docSnap: never) => void) => void }) => void
    ) => {
      onNext({ forEach: () => {} });
      return () => {};
    }
  ),
}));

vi.mock('../../src/services/challengeService', () => ({
  joinMonthlyChallengeBatch: (...args: unknown[]) => mockJoinBatch(...args),
  leaveMonthlyChallengeBatch: (...args: unknown[]) => mockLeaveBatch(...args),
  cheerChallengeParticipantBatch: (...args: unknown[]) =>
    mockCheerBatch(...args),
  syncChallengeParticipantProgressBatch: (...args: unknown[]) =>
    mockSyncBatch(...args),
  createCustomMonthlyChallenge: (...args: unknown[]) =>
    mockCreateCustom(...args),
}));

import '../../src/i18n';
import MonthlyChallengesSection from '../../src/components/challenges/MonthlyChallengesSection';
import type {
  ChallengeParticipantDoc,
  GymCheckInDoc,
  WorkoutLogDoc,
} from '../../src/types/fitness';
import {
  buildDefaultMonthlyChallenges,
  computeChallengeProgress,
  computeUserChallengeMetricValue,
  extractLogVolumeKg,
  mergeMonthlyChallenges,
  sortChallengeParticipants,
} from '../../src/utils/monthlyChallenges';

describe('Aylık Challenge & Mikro Topluluk', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('aylık challenge metriklerini (benzersiz salon günü, 10 ton hacim, seans ve aktif dakika) doğru hesaplar', () => {
    const monthKey = '2026-12';
    const logs: WorkoutLogDoc[] = [
      {
        id: 'w1',
        userId: 'u1',
        routineTitle: 'Göğüs & Sırt',
        category: 'Kuvvet',
        completedSets: 4,
        weightKg: 80,
        durationMin: 55,
        performedDate: '2026-12-01',
        notes: 'Hacim: 6400 kg · 1RM: 105 kg',
      },
      {
        id: 'w2',
        userId: 'u1',
        routineTitle: 'Bacak Günü',
        category: 'Kuvvet',
        completedSets: 40,
        weightKg: 100,
        durationMin: 65,
        performedDate: '2026-12-03',
      },
      {
        id: 'w_prev_month',
        userId: 'u1',
        routineTitle: 'Geçen Ay',
        category: 'Kuvvet',
        completedSets: 10,
        weightKg: 100,
        durationMin: 50,
        performedDate: '2026-11-28',
      },
    ];

    const checkIns: GymCheckInDoc[] = [
      {
        id: 'ci1',
        userId: 'u1',
        memberName: 'Ayşe Kaya',
        qrCode: 'AKIN:MEMBER:u1',
        checkInDate: '2026-12-01', // w1 ile aynı gün -> tek sayılmalı
        checkInTime: '18:00',
        entryMethod: 'QR Okuma',
        membershipStatus: 'aktif',
      },
      {
        id: 'ci2',
        userId: 'u1',
        memberName: 'Ayşe Kaya',
        qrCode: 'AKIN:MEMBER:u1',
        checkInDate: '2026-12-05',
        checkInTime: '19:15',
        entryMethod: 'QR Okuma',
        membershipStatus: 'aktif',
      },
    ];

    // w1'de Focus Mode Hacim: 6400 kg notu okunur, w2'de 40*100 = 4000 kg -> toplam 10400 kg
    expect(extractLogVolumeKg(logs[0])).toBe(6400);
    expect(extractLogVolumeKg(logs[1])).toBe(4000);

    expect(
      computeUserChallengeMetricValue('gym_days', monthKey, logs, checkIns)
    ).toBe(3); // Dec 1, Dec 3, Dec 5
    expect(
      computeUserChallengeMetricValue('volume_kg', monthKey, logs, checkIns)
    ).toBe(10400);
    expect(
      computeUserChallengeMetricValue(
        'workout_sessions',
        monthKey,
        logs,
        checkIns
      )
    ).toBe(2);
    expect(
      computeUserChallengeMetricValue(
        'active_minutes',
        monthKey,
        logs,
        checkIns
      )
    ).toBe(120);

    const volProg = computeChallengeProgress(10000, 10400);
    expect(volProg.isCompleted).toBe(true);
    expect(volProg.progressPct).toBe(100);
  });

  it('varsayılan challenge listesini Firestore verisiyle birleştirir ve katılımcıları doğru sıralar', () => {
    const defaults = buildDefaultMonthlyChallenges('2026-12');
    expect(defaults.map((c) => c.challengeId)).toEqual([
      '2026-12_days12',
      '2026-12_volume10t',
      '2026-12_sessions8',
      '2026-12_minutes450',
    ]);

    const merged = mergeMonthlyChallenges(
      [
        {
          ...defaults[0],
          participantsCount: 14,
          completedCount: 4,
        },
        {
          id: '2026-12_custom_99',
          challengeId: '2026-12_custom_99',
          monthKey: '2026-12',
          title: 'Aralık Kardiyo Sprinti',
          description: '600 dakika aktif kardiyo tamamla.',
          metricType: 'active_minutes',
          targetValue: 600,
          unitLabel: 'dk',
          badgeId: 'custom_sprint',
          badgeTitle: 'Sprint Rozeti',
          badgeTier: 'gumus',
          participantsCount: 5,
          completedCount: 1,
          isActive: true,
          createdBy: 'admin_1',
        },
      ],
      '2026-12'
    );

    expect(merged).toHaveLength(5);
    expect(merged[0].participantsCount).toBe(14);
    expect(merged[4].challengeId).toBe('2026-12_custom_99');

    const participants: ChallengeParticipantDoc[] = [
      {
        id: 'u2',
        challengeId: '2026-12_days12',
        userId: 'u2',
        displayName: 'Can D.',
        monthKey: '2026-12',
        currentValue: 8,
        targetValue: 12,
        progressPct: 67,
        isCompleted: false,
        badgeTitle: 'Demir Devamlılık Rozeti',
        badgeTier: 'altin',
        cheersCount: 1,
      },
      {
        id: 'u1',
        challengeId: '2026-12_days12',
        userId: 'u1',
        displayName: 'Ayşe K.',
        monthKey: '2026-12',
        currentValue: 12,
        targetValue: 12,
        progressPct: 100,
        isCompleted: true,
        badgeTitle: 'Demir Devamlılık Rozeti',
        badgeTier: 'altin',
        cheersCount: 3,
      },
    ];

    const sorted = sortChallengeParticipants(participants);
    expect(sorted[0].userId).toBe('u1');
  });

  it('MonthlyChallengesSection katılım, rozet kilidi açma ve mikro topluluk akışını render eder', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const mockUser = {
      uid: 'user_challenge_1',
      displayName: 'Zeynep Yılmaz',
      email: 'zeynep@akin.test',
    } as User;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;
    const monthKey = `${yyyy}-${mm}`;

    mockJoinBatch.mockResolvedValue({
      id: mockUser.uid,
      challengeId: `${monthKey}_volume10t`,
      userId: mockUser.uid,
      displayName: 'Zeynep Y.',
      monthKey,
      currentValue: 10500,
      targetValue: 10000,
      progressPct: 100,
      isCompleted: true,
      badgeTitle: '10 Ton Kulübü Rozeti',
      badgeTier: 'altin',
      cheersCount: 0,
    });

    const externalLogs: WorkoutLogDoc[] = [
      {
        id: 'log_10t',
        userId: mockUser.uid,
        routineTitle: 'Toplam Güç',
        category: 'Kuvvet',
        completedSets: 50,
        weightKg: 210,
        durationMin: 60,
        performedDate: todayStr,
      },
    ];

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <MonthlyChallengesSection
            currentUser={mockUser}
            externalLogs={externalLogs}
            externalCheckIns={[]}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      screen.getByTestId('monthly-challenges-section')
    ).toBeInTheDocument();
    expect(screen.getByText('Bu Ay 12 Gün Salona Gel')).toBeInTheDocument();
    expect(screen.getByText('Toplam 10 Ton Hacim')).toBeInTheDocument();

    const volumeCard = screen.getByTestId(`challenge-card-${monthKey}_volume10t`);
    const joinBtn = volumeCard.querySelector('button');
    expect(joinBtn).not.toBeNull();
    fireEvent.click(joinBtn!);

    await waitFor(() => {
      expect(mockJoinBatch).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText('1 Rozet Kazanıldı')).toBeInTheDocument();

    const microBtn = volumeCard.querySelector(
      'button[aria-expanded]'
    ) as HTMLButtonElement;
    fireEvent.click(microBtn);

    const communityPanel = screen.getByTestId('micro-community-panel');
    expect(communityPanel).toHaveTextContent('Zeynep Y.');
  });
});
