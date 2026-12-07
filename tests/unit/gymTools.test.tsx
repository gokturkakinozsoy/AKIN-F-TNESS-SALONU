import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../../src/i18n';
import {
  buildCompactSessionNotes,
  calculateBarbellPlates,
  calculateOneRepMax,
  computeWorkoutSessionStats,
  renderWorkoutSummaryCardCanvas,
  type WorkoutSetEntry,
} from '../../src/utils/gymTools';
import BarbellPlateCalculator from '../../src/components/workouts/tools/BarbellPlateCalculator';
import OneRepMaxEstimator from '../../src/components/workouts/tools/OneRepMaxEstimator';
import WorkoutFocusModeModal from '../../src/components/workouts/WorkoutFocusModeModal';

describe('Salon İçi Araçlar (Plaka, 1RM, Superset/Dropset, Özet Kartı)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('calculateBarbellPlates hedef ağırlık, bar tipi ve eksik plaka durumlarını doğru hesaplar', () => {
    const res100 = calculateBarbellPlates(100, 20);
    expect(res100.isExactMatch).toBe(true);
    expect(res100.perSideTargetKg).toBe(40);
    expect(res100.platesPerSide.map((p) => [p.weightKg, p.count])).toEqual([
      [25, 1],
      [15, 1],
    ]);
    expect(res100.actualTotalKg).toBe(100);

    // 25 kg plaka devre dışı bırakıldığında 20 kg ile çözülmeli
    const resNo25 = calculateBarbellPlates(100, 20, [20, 15, 10, 5, 2.5, 1.25]);
    expect(resNo25.isExactMatch).toBe(true);
    expect(resNo25.platesPerSide.map((p) => [p.weightKg, p.count])).toEqual([
      [20, 2],
    ]);

    // 1.25 kg yoksa 62.5 kg tam çıkmaz ve kalan farkı raporlar
    const resApprox = calculateBarbellPlates(62.5, 20, [20, 10, 5, 2.5]);
    expect(resApprox.actualTotalKg).toBe(60);
    expect(resApprox.isExactMatch).toBe(false);
    expect(resApprox.remainderKg).toBe(2.5);
  });

  it('calculateOneRepMax Epley/Brzycki/Lombardi ortalaması ve yükleme yüzdelerini üretir', () => {
    const single = calculateOneRepMax(100, 1);
    expect(single.estimated1RM).toBe(100);

    const eightReps = calculateOneRepMax(80, 8);
    expect(eightReps.epleyKg).toBeCloseTo(101.3, 1);
    expect(eightReps.brzyckiKg).toBeCloseTo(99.3, 1);
    expect(eightReps.lombardiKg).toBeCloseTo(98.5, 1);
    expect(eightReps.estimated1RM).toBe(99.5);

    const pct80 = eightReps.zones.find((z) => z.pct === 80);
    expect(pct80).toBeDefined();
    expect(pct80!.weightKg).toBeGreaterThan(75);
    expect(eightReps.zones).toHaveLength(8);
  });

  it('computeWorkoutSessionStats ve buildCompactSessionNotes superset/dropset hacmini ve 300 karakter sınırını korur', () => {
    const entries: WorkoutSetEntry[] = [
      {
        id: '1',
        exerciseName: 'Bench Press',
        kind: 'normal',
        weightKg: 80,
        reps: 8,
        loggedAtSec: 60,
      },
      {
        id: '2',
        exerciseName: 'Incline Dumbbell Press',
        kind: 'superset',
        weightKg: 30,
        reps: 10,
        pairedExercise: 'Cable Fly',
        pairedWeightKg: 15,
        pairedReps: 12,
        loggedAtSec: 180,
      },
      {
        id: '3',
        exerciseName: 'Lateral Raise',
        kind: 'dropset',
        weightKg: 15,
        reps: 10,
        dropStages: [
          { weightKg: 15, reps: 10 },
          { weightKg: 10, reps: 12 },
          { weightKg: 5, reps: 15 },
        ],
        loggedAtSec: 300,
      },
    ];

    const stats = computeWorkoutSessionStats(entries, 0, 40);
    expect(stats.normalCount).toBe(1);
    expect(stats.supersetCount).toBe(1);
    expect(stats.dropsetCount).toBe(1);
    // 1 + 2 (superset) + 3 (dropStages) = 6
    expect(stats.totalCompletedSets).toBe(6);
    // 640 + (300 + 180) + (150 + 120 + 75) = 1465
    expect(stats.totalVolumeKg).toBe(1465);
    expect(stats.heaviestWeightKg).toBe(80);
    expect(stats.bestEstimated1RM).toBeGreaterThan(95);

    const notes = buildCompactSessionNotes('Çok verimli göğüs seansı', stats, {
      supersetTag: 'Süperset',
      dropsetTag: 'Dropset',
      est1RmTag: '1RM',
      volumeTag: 'Hacim',
    });
    expect(notes).toContain('Süperset: 1');
    expect(notes).toContain('Dropset: 1');
    expect(notes!.length).toBeLessThanOrEqual(300);
  });

  it('BarbellPlateCalculator ve OneRepMaxEstimator kullanıcı etkileşimini destekler', () => {
    const onWeightChange = vi.fn();
    render(
      <BarbellPlateCalculator
        targetWeightKg={80}
        onTargetWeightChange={onWeightChange}
      />
    );

    expect(screen.getByText(/Yüklü Toplam/i)).toBeInTheDocument();
    expect(screen.getByText(/80 kg/i)).toBeInTheDocument();
    expect(screen.getByText(/1 × 25 kg/)).toBeInTheDocument();
    expect(screen.getByText(/1 × 5 kg/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '5 kg artır' }));
    expect(onWeightChange).toHaveBeenCalledWith(85);

    cleanup();

    const onSendPlate = vi.fn();
    render(
      <OneRepMaxEstimator
        initialWeightKg={100}
        onSendWeightToPlateCalc={onSendPlate}
      />
    );

    const estText = screen.getByTestId('estimated-1rm-value').textContent;
    expect(estText).toMatch(/\d+(\.5)? kg/);

    fireEvent.click(screen.getByRole('button', { name: /Plakaya Aktar/i }));
    expect(onSendPlate).toHaveBeenCalled();
  });

  it('WorkoutFocusModeModal içinde superset/dropset kaydı, plaka sekmesi ve antrenman bitişi Story/Kare PNG kartı çalışır', async () => {
    const onFinish = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();

    render(
      <WorkoutFocusModeModal
        isOpen
        weeklyStreak={4}
        athleteName="Test Sporcu"
        onClose={onClose}
        onFinishWorkout={onFinish}
      />
    );

    // Süperset moduna geçip kaydet
    fireEvent.click(screen.getByRole('button', { name: 'Süperset' }));
    fireEvent.change(screen.getByLabelText(/Eşleştirilen Hareket/i), {
      target: { value: 'Dumbbell Row' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Süperseti Kaydet' }));

    // Dropset moduna geçip kaydet
    fireEvent.click(screen.getByRole('button', { name: 'Dropset' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dropseti Kaydet' }));

    // Plaka hesaplayıcı ve 1RM sekmelerine geç
    fireEvent.click(screen.getByRole('tab', { name: 'Plaka Hesaplayıcı' }));
    expect(screen.getByTestId('barbell-plate-calculator')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '1RM Tahmini' }));
    expect(screen.getByTestId('one-rep-max-estimator')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Canlı Antrenman' }));

    // Antrenmanı Bitir ve Kaydet -> Story (9:16) / Kare (1:1) Özet Kartına geçer
    fireEvent.click(
      screen.getByRole('button', { name: 'Antrenmanı Bitir ve Kaydet' })
    );

    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });

    const summaryCard = await screen.findByTestId(
      'workout-completion-summary-card'
    );
    expect(summaryCard).toBeInTheDocument();
    expect(summaryCard).toHaveTextContent(/Antrenman Tamamlandı ve Kaydedildi/i);
    expect(summaryCard).toHaveTextContent(/Süperset: 1/i);
    expect(summaryCard).toHaveTextContent(/Dropset: 1/i);

    // Story (9:16) -> Kare (1:1) format geçişi
    const squareBtn = screen.getByRole('button', { name: 'Kare (1:1)' });
    fireEvent.click(squareBtn);
    expect(squareBtn).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'Kare PNG İndir' })
    ).toBeInTheDocument();
  });

  it('renderWorkoutSummaryCardCanvas Story (1080x1920) ve Square (1080x1080) boyutlarında canvas üretir', () => {
    const mockCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      createLinearGradient: () => ({ addColorStop: () => {} }),
      fillRect: () => {},
      beginPath: () => {},
      roundRect: () => {},
      fill: () => {},
      stroke: () => {},
      moveTo: () => {},
      lineTo: () => {},
      fillText: () => {},
      measureText: () => ({ width: 100 }),
    } as unknown as CanvasRenderingContext2D;

    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreate(tagName);
      if (tagName === 'canvas') {
        vi.spyOn(el as HTMLCanvasElement, 'getContext').mockReturnValue(mockCtx);
      }
      return el;
    });

    const sampleData = {
      title: 'İtiş Günü',
      category: 'Kuvvet' as const,
      categoryLabel: 'Kuvvet',
      muscleGroup: 'Göğüs' as const,
      muscleLabel: 'Göğüs',
      performedDate: '2026-12-02',
      durationMin: 48,
      completedSets: 14,
      totalVolumeKg: 4200,
      heaviestWeightKg: 90,
      bestEstimated1RM: 112.5,
      supersetCount: 2,
      dropsetCount: 1,
      weeklyStreak: 5,
      highlightLines: ['Bench Press: 90 kg × 6'],
    };

    const labels = {
      brandTitle: 'AKIN FİTNESS SALONU',
      eyebrow: 'ANTRENMAN ÖZETİ',
      durationLabel: 'SÜRE',
      setsLabel: 'TOPLAM SET',
      volumeLabel: 'TOPLAM HACİM',
      oneRmLabel: 'TAHMİNİ 1RM',
      highlightsLabel: 'ÖNE ÇIKAN SETLER',
      supersetTag: 'Süperset',
      dropsetTag: 'Dropset',
      streakText: '5 Haftalık Seri',
      footerSite: 'akinfitness.app',
      minShort: 'dk',
    };

    const storyCanvas = renderWorkoutSummaryCardCanvas(sampleData, 'story', labels);
    expect(storyCanvas.width).toBe(1080);
    expect(storyCanvas.height).toBe(1920);

    const squareCanvas = renderWorkoutSummaryCardCanvas(sampleData, 'square', labels);
    expect(squareCanvas.width).toBe(1080);
    expect(squareCanvas.height).toBe(1080);
  });
});
