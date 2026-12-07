import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../../src/i18n';
import InteractiveMuscleMapFilter from '../../src/components/equipment/InteractiveMuscleMapFilter';
import { SvgTrendLineChart } from '../../src/components/workouts/ProgressCharts';
import {
  MonthlyRevenueSvgChart,
  VisitSvgChart,
} from '../../src/components/admin/overview/AdminOverviewCharts';
import {
  getEquipmentForMuscleRegion,
  mapMuscleRegionToFilter,
} from '../../src/utils/muscleMapHelpers';
import {
  buildBodyWeightSeries,
  buildWeightProgressionSeries,
} from '../../src/utils/progressAnalytics';
import { buildAdminOverviewAnalytics } from '../../src/utils/adminAnalytics';
import type { WeightLogDoc, WorkoutLogDoc } from '../../src/types/fitness';

describe('Etkileşimli SVG Kas Haritası & Araçlar Testleri', () => {
  afterEach(() => {
    cleanup();
  });

  it('kas bölgesi yardımcı fonksiyonları filtre eşlemesini ve ilgili ekipmanları doğru döner', () => {
    expect(mapMuscleRegionToFilter('chest')).toBe('chest');
    expect(mapMuscleRegionToFilter('lats')).toBe('back');
    expect(mapMuscleRegionToFilter('quads')).toBe('legs');
    expect(mapMuscleRegionToFilter('biceps')).toBe('shoulders-arms');
    expect(mapMuscleRegionToFilter('core')).toBe('core-cardio');

    const chestStations = getEquipmentForMuscleRegion('chest');
    expect(
      chestStations.some((item) => item.id === 'chest-press-selectorized')
    ).toBe(true);
    expect(
      chestStations.some((item) => item.id === 'cable-crossover')
    ).toBe(true);

    const latStations = getEquipmentForMuscleRegion('lats');
    expect(latStations.some((item) => item.id === 'lat-pulldown')).toBe(true);
  });

  it('InteractiveMuscleMapFilter ön/arka kas bölgelerinde tıklama ve klavye (Enter/Ok) ile filtreleme yapar', () => {
    const onSelectMuscle = vi.fn();
    render(
      <InteractiveMuscleMapFilter
        selectedMuscle="Tümü"
        effectiveGoal="kas-gelistirme"
        onSelectMuscle={onSelectMuscle}
      />
    );

    const chestRegion = screen.getByRole('button', {
      name: /Göğüs \(Pektoral\) — Göğüs istasyonlarını filtrele/i,
    });
    expect(chestRegion).toBeInTheDocument();

    fireEvent.click(chestRegion);
    expect(onSelectMuscle).toHaveBeenCalledWith('chest');

    const latsRegion = screen.getByRole('button', {
      name: /Kanat \(Latissimus Dorsi\) — Sırt istasyonlarını filtrele/i,
    });
    latsRegion.focus();
    fireEvent.keyDown(latsRegion, { key: 'Enter' });
    expect(onSelectMuscle).toHaveBeenCalledWith('back');
  });

  it('SvgTrendLineChart klavye ok tuşları, Home/End ve Escape ile yüzen detaylı tooltip açıp günceller', () => {
    render(
      <SvgTrendLineChart
        gradientId="test-trend"
        unit="kg"
        emptyTitle="Boş"
        emptyDescription="Veri yok"
        points={[
          {
            id: 'p1',
            date: '2026-11-10',
            label: '10 Kas',
            value: 70,
            subtitle: 'Göğüs · 4x10',
          },
          {
            id: 'p2',
            date: '2026-11-18',
            label: '18 Kas',
            value: 75,
            subtitle: 'Göğüs · 4x10',
          },
          {
            id: 'p3',
            date: '2026-11-26',
            label: '26 Kas',
            value: 80,
            subtitle: 'Göğüs · 4x8',
          },
        ]}
      />
    );

    const chartGroup = screen.getByRole('group', {
      name: /Zaman içi değişim grafiği/i,
    });

    fireEvent.focus(chartGroup);
    const tooltip = screen.getByTestId('chart-floating-tooltip');
    expect(tooltip).toHaveTextContent('80 kg');
    expect(tooltip).toHaveTextContent('+5 kg');

    fireEvent.keyDown(chartGroup, { key: 'ArrowLeft' });
    expect(tooltip).toHaveTextContent('75 kg');
    expect(tooltip).toHaveTextContent('+5 kg');

    fireEvent.keyDown(chartGroup, { key: 'Home' });
    expect(tooltip).toHaveTextContent('70 kg');

    fireEvent.keyDown(chartGroup, { key: 'End' });
    expect(tooltip).toHaveTextContent('80 kg');

    fireEvent.keyDown(chartGroup, { key: 'Escape' });
    expect(
      screen.queryByTestId('chart-floating-tooltip')
    ).not.toBeInTheDocument();
  });

  it('Yönetici grafikleri (MonthlyRevenueSvgChart ve VisitSvgChart) klavye navigasyonuyla detaylı tooltip gösterir', () => {
    const revHover = vi.fn();
    const { unmount } = render(
      <MonthlyRevenueSvgChart
        activeIdx={1}
        onHover={revHover}
        points={[
          {
            monthKey: '2026-10',
            label: 'Eki 26',
            revenueTry: 10000,
            txCount: 8,
            newCount: 4,
            renewalCount: 4,
            newRevenueTry: 6000,
            renewalRevenueTry: 4000,
          },
          {
            monthKey: '2026-11',
            label: 'Kas 26',
            revenueTry: 15000,
            txCount: 11,
            newCount: 6,
            renewalCount: 5,
            newRevenueTry: 9000,
            renewalRevenueTry: 6000,
          },
        ]}
      />
    );

    const revGroup = screen.getByRole('group', { name: /Aylık gelir grafiği/i });
    fireEvent.focus(revGroup);
    const revTooltip = screen.getByTestId('chart-floating-tooltip');
    expect(revTooltip).toHaveTextContent('+50%');
    fireEvent.keyDown(revGroup, { key: 'ArrowLeft' });
    expect(revHover).toHaveBeenCalledWith(0);
    unmount();

    const visitHover = vi.fn();
    render(
      <VisitSvgChart
        activeIdx={0}
        onHover={visitHover}
        points={[
          {
            key: '2026-11-28',
            label: '28.11',
            fullLabel: '2026-11-28',
            totalVisits: 20,
            qrVisits: 16,
            manualVisits: 4,
            uniqueVisitors: 18,
          },
        ]}
      />
    );

    const visitGroup = screen.getByRole('group', {
      name: /Salon ziyaretleri grafiği/i,
    });
    fireEvent.focus(visitGroup);
    const visitTooltip = screen.getByTestId('chart-floating-tooltip');
    expect(visitTooltip).toHaveTextContent('20 giriş');
    expect(visitTooltip).toHaveTextContent('QR %80');
  });

  it('progressAnalytics 7 gün ve özel başlangıç–bitiş tarih aralığı filtrelerini uygular', () => {
    const logs: WorkoutLogDoc[] = [
      {
        id: 'w1',
        userId: 'u1',
        routineTitle: 'Eski Squat',
        muscleGroup: 'Bacak',
        category: 'Kuvvet',
        performedDate: '2026-10-05',
        completedSets: 4,
        weightKg: 90,
        durationMin: 40,
      },
      {
        id: 'w2',
        userId: 'u1',
        routineTitle: 'Kasım Bench',
        muscleGroup: 'Göğüs',
        category: 'Kuvvet',
        performedDate: '2026-11-20',
        completedSets: 4,
        weightKg: 80,
        durationMin: 45,
      },
      {
        id: 'w3',
        userId: 'u1',
        routineTitle: 'Son Bench',
        muscleGroup: 'Göğüs',
        category: 'Kuvvet',
        performedDate: '2026-11-27',
        completedSets: 5,
        weightKg: 85,
        durationMin: 50,
      },
    ];

    const weights: WeightLogDoc[] = [
      { id: 'bw1', userId: 'u1', weightKg: 82, recordedDate: '2026-10-10' },
      { id: 'bw2', userId: 'u1', weightKg: 80.5, recordedDate: '2026-11-25' },
    ];

    const last7dStrength = buildWeightProgressionSeries(
      logs,
      'Tümü',
      3,
      '2026-11-28',
      { preset: '7d' }
    );
    expect(last7dStrength.points).toHaveLength(1);
    expect(last7dStrength.points[0].id).toBe('w3');

    const customRangeStrength = buildWeightProgressionSeries(
      logs,
      'Tümü',
      3,
      '2026-11-28',
      { preset: 'custom', startDate: '2026-11-01', endDate: '2026-11-22' }
    );
    expect(customRangeStrength.points).toHaveLength(1);
    expect(customRangeStrength.points[0].id).toBe('w2');

    const customWeights = buildBodyWeightSeries(
      weights,
      6,
      '2026-11-28',
      { preset: 'custom', startDate: '2026-10-01', endDate: '2026-10-31' }
    );
    expect(customWeights.points).toHaveLength(1);
    expect(customWeights.points[0].id).toBe('bw1');
  });

  it('buildAdminOverviewAnalytics özel ve ön tanımlı tarih aralığı filtreleriyle ziyaret ve gelir serilerini filtreler', () => {
    const analytics7d = buildAdminOverviewAnalytics({
      registeredUsers: [],
      memberships: [],
      payments: [
        {
          id: 'pay1',
          userId: 'u1',
          memberName: 'Eski',
          packageId: 'monthly',
          packageName: 'Aylık',
          durationMonths: 1,
          amountTry: 1200,
          paymentMethod: 'Kredi / Banka Kartı',
          transactionType: 'Yeni Üyelik',
          periodStart: '2026-10-12',
          periodEnd: '2026-11-12',
          status: 'ödendi',
        },
        {
          id: 'pay2',
          userId: 'u2',
          memberName: 'Güncel',
          packageId: 'quarterly',
          packageName: '3 Aylık',
          durationMonths: 3,
          amountTry: 3200,
          paymentMethod: 'Salon Veznesi',
          transactionType: 'Yeni Üyelik',
          periodStart: '2026-11-26',
          periodEnd: '2027-02-26',
          status: 'ödendi',
        },
      ],
      checkIns: [
        {
          id: 'c1',
          userId: 'u1',
          memberName: 'Eski',
          qrCode: 'QR1',
          checkInDate: '2026-11-10',
          checkInTime: '10:00',
          entryMethod: 'QR Okuma',
          membershipStatus: 'aktif',
        },
        {
          id: 'c2',
          userId: 'u2',
          memberName: 'Güncel',
          qrCode: 'QR2',
          checkInDate: '2026-11-27',
          checkInTime: '18:30',
          entryMethod: 'QR Okuma',
          membershipStatus: 'aktif',
        },
      ],
      sharedRoutines: [],
      trainerPrograms: [],
      workoutLogs: [],
      favoriteEquipments: [],
      todayDateStr: '2026-11-28',
      dateRange: { preset: '7d' },
    });

    expect(analytics7d.appliedDateRange).toEqual({
      preset: '7d',
      startDate: '2026-11-22',
      endDate: '2026-11-28',
    });
    expect(analytics7d.visitStats.dailySeries).toHaveLength(7);
    expect(analytics7d.visitStats.totalVisits).toBe(1);
    expect(analytics7d.revenueStats.totalRevenueTry).toBe(3200);
    expect(analytics7d.revenueStats.totalPaymentsCount).toBe(1);

    const analyticsCustom = buildAdminOverviewAnalytics({
      registeredUsers: [],
      memberships: [],
      payments: [
        {
          id: 'pay1',
          userId: 'u1',
          memberName: 'Eski',
          packageId: 'monthly',
          packageName: 'Aylık',
          durationMonths: 1,
          amountTry: 1200,
          paymentMethod: 'Kredi / Banka Kartı',
          transactionType: 'Yeni Üyelik',
          periodStart: '2026-10-12',
          periodEnd: '2026-11-12',
          status: 'ödendi',
        },
      ],
      checkIns: [],
      sharedRoutines: [],
      trainerPrograms: [],
      workoutLogs: [],
      favoriteEquipments: [],
      todayDateStr: '2026-11-28',
      dateRange: {
        preset: 'custom',
        startDate: '2026-10-01',
        endDate: '2026-10-31',
      },
    });

    expect(analyticsCustom.revenueStats.totalRevenueTry).toBe(1200);
    expect(analyticsCustom.visitStats.dailySeries.length).toBeGreaterThan(0);
  });
});
