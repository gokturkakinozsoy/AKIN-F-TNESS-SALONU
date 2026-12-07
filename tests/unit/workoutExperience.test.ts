import { describe, expect, it } from 'vitest';
import {
  applyProgressiveOverloadToAiPlan,
  applyProgressiveOverloadToRoutine,
  buildNextWeekTitle,
  extractWeekNumberFromTitle,
  progressSetOrRepPattern,
} from '../../src/utils/progressiveOverload';
import {
  buildBodyFatSeries,
  buildPersonalRecords,
  buildVolumeProgressionSeries,
  classifyBmi,
  computeBmiStats,
  computeWorkoutBadges,
} from '../../src/utils/progressAnalytics';
import {
  DEFAULT_FORM_COACH_DISCLAIMER,
  FormCoachInputSchema,
  FormCoachResponseSchema,
  GenerateRoutineInputSchema,
  sanitizeFormCoachResponse,
} from '../../api/_lib/aiSchemas';
import type {
  GeneratedWorkoutPlan,
  SharedRoutineDoc,
  WeightLogDoc,
  WorkoutLogDoc,
} from '../../src/types/fitness';

describe('Progressive Overload Helpers', () => {
  it('progresses rep counts and upgrades set volume at 12 reps', () => {
    const step1 = progressSetOrRepPattern('Chest Press 3x10');
    expect(step1.changed).toBe(true);
    expect(step1.updated).toContain('3x12');

    const step2 = progressSetOrRepPattern('Chest Press 3x12');
    expect(step2.changed).toBe(true);
    expect(step2.updated).toContain('4x10 (+%2.5–5 yük)');

    const cardio = progressSetOrRepPattern('20 dk orta tempo koşu');
    expect(cardio.changed).toBe(true);
    expect(cardio.updated).toContain('23 dk');
  });

  it('extracts and increments week numbers cleanly on titles', () => {
    expect(extractWeekNumberFromTitle('Üst Vücut Güç - Hafta 2')).toBe(2);
    expect(extractWeekNumberFromTitle('Başlangıç Programı')).toBeNull();
    expect(buildNextWeekTitle('Üst Vücut Güç - Hafta 2', 3)).toBe(
      'Üst Vücut Güç - Hafta 3'
    );
    expect(buildNextWeekTitle('Başlangıç Programı', 2)).toBe(
      'Başlangıç Programı - Hafta 2'
    );
  });

  it('applies progressive overload to AI generated plan and shared routine', () => {
    const plan: GeneratedWorkoutPlan = {
      title: 'Hipertrofi Rotası',
      category: 'Kuvvet',
      durationMin: 45,
      targetDays: 3,
      level: 'Orta',
      description: 'Göğüs ve sırt odaklı güçlenme programı.',
      warmupTip: '5 dakika dinamik ısınma',
      cooldownTip: '5 dakika statik esneme',
      equipments: ['Chest Press', 'Lat Pulldown'],
      exercises: [
        {
          name: 'Chest Press',
          targetMuscle: 'Göğüs',
          sets: '3x10',
          howTo: 'Sırtı mindere yaslayarak kontrollü itin.',
          safetyTip: 'Dirsekleri kilitlemeyin.',
        },
      ],
      steps: ['Isınma yapın.', 'Chest Press 3x10 uygulayın.'],
    };

    const nextPlan = applyProgressiveOverloadToAiPlan(plan);
    expect(nextPlan.title).toBe('Hipertrofi Rotası - Hafta 2');
    expect(nextPlan.exercises[0].sets).toContain('3x12');
    expect(nextPlan.steps[1]).toContain('3x12');
    expect(nextPlan.steps.length).toBeLessThanOrEqual(25);

    const routine: SharedRoutineDoc = {
      id: 'r1',
      userId: 'u1',
      authorName: 'Üye',
      title: 'Kuvvet Serisi - Hafta 2',
      durationMin: 40,
      targetDays: 4,
      category: 'Kuvvet',
      goal: 'kas-gelistirme',
      equipments: ['Leg Press', 'Lat Pulldown'],
      steps: ['Leg Press 3 set 12 tekrar uygulayın.', 'Soğuma yapın.'],
      status: 'taslak',
      weekNumber: 2,
    };

    const nextRoutine = applyProgressiveOverloadToRoutine(routine);
    expect(nextRoutine.weekNumber).toBe(3);
    expect(nextRoutine.title).toBe('Kuvvet Serisi - Hafta 3');
    expect(nextRoutine.steps[0]).toContain('4 set 10 tekrar (+%2.5–5 yük)');
    expect(nextRoutine.durationMin).toBe(45);
  });
});

describe('Workout Analytics, Body Composition & Badges', () => {
  const sampleLogs: WorkoutLogDoc[] = [
    {
      id: 'w1',
      userId: 'u1',
      routineTitle: 'Göğüs İtiş',
      category: 'Kuvvet',
      muscleGroup: 'Göğüs',
      completedSets: 4,
      weightKg: 80,
      durationMin: 45,
      performedDate: '2026-11-10',
    },
    {
      id: 'w2',
      userId: 'u1',
      routineTitle: 'Göğüs İtiş',
      category: 'Kuvvet',
      muscleGroup: 'Göğüs',
      completedSets: 5,
      weightKg: 90,
      durationMin: 50,
      performedDate: '2026-11-18',
    },
    {
      id: 'w3',
      userId: 'u1',
      routineTitle: 'Bacak & Kalça',
      category: 'Kuvvet',
      muscleGroup: 'Bacak',
      completedSets: 4,
      weightKg: 140,
      durationMin: 55,
      performedDate: '2026-11-20',
    },
  ];

  const sampleWeights: WeightLogDoc[] = [
    {
      id: 'wt1',
      userId: 'u1',
      weightKg: 82.0,
      bodyFatPct: 19.5,
      waistCm: 88,
      recordedDate: '2026-11-01',
    },
    {
      id: 'wt2',
      userId: 'u1',
      weightKg: 80.5,
      bodyFatPct: 18.2,
      waistCm: 86,
      chestCm: 102,
      armCm: 37.5,
      recordedDate: '2026-11-22',
    },
  ];

  it('builds cumulative volume series and personal records', () => {
    const volume = buildVolumeProgressionSeries(
      sampleLogs,
      'Tümü',
      3,
      '2026-11-25'
    );
    // 4*80=320, 5*90=450, 4*140=560 => total 1330
    expect(volume.totalVolumeKg).toBe(1330);
    expect(volume.peakSessionVolumeKg).toBe(560);
    expect(volume.points[2].cumulativeVolumeKg).toBe(1330);

    const prs = buildPersonalRecords(sampleLogs);
    expect(prs.heaviestLift?.title).toBe('Bacak & Kalça');
    expect(prs.heaviestLift?.maxWeightKg).toBe(140);
    expect(prs.records.find((r) => r.title === 'Göğüs İtiş')?.maxWeightKg).toBe(
      90
    );
  });

  it('computes BMI, body fat series and workout badges', () => {
    expect(classifyBmi(22.4)).toBe('Normal');
    expect(classifyBmi(27.1)).toBe('Fazla Kilolu');

    const comp = computeBmiStats(sampleWeights, 180, 82);
    expect(comp.latestWeightKg).toBe(80.5);
    expect(comp.bmi).toBe(24.8);
    expect(comp.bmiCategory).toBe('Normal');
    expect(comp.bodyFatDeltaPct).toBe(-1.3);
    expect(comp.waistDeltaCm).toBe(-2);
    expect(comp.latestArmCm).toBe(37.5);

    const fatSeries = buildBodyFatSeries(sampleWeights, 3, '2026-11-25');
    expect(fatSeries.points).toHaveLength(2);
    expect(fatSeries.deltaPct).toBe(-1.3);

    const badges = computeWorkoutBadges({
      logs: sampleLogs,
      weightLogs: sampleWeights,
      currentStreakWeeks: 4,
      thisWeekCount: 3,
      weeklyTarget: 3,
    });
    expect(badges.find((b) => b.id === 'first-session')?.earned).toBe(true);
    expect(badges.find((b) => b.id === 'weekly-goal')?.earned).toBe(true);
    expect(badges.find((b) => b.id === 'streak-4w')?.earned).toBe(true);
    expect(badges.find((b) => b.id === 'body-tracker')?.earned).toBe(false);
  });
});

describe('AI History Context & Form Coach Schemas', () => {
  it('validates GenerateRoutineInputSchema with historyContext', () => {
    const parsed = GenerateRoutineInputSchema.safeParse({
      goal: 'kas-gelistirme',
      level: 'Orta',
      durationMin: 50,
      targetDays: 4,
      focusArea: 'Göğüs ve Arka Kol (İtiş)',
      historyContext: {
        totalSessions: 12,
        currentStreakDays: 3,
        latestWeightKg: 79.5,
        recentWorkouts: [
          {
            title: 'Göğüs İtiş',
            category: 'Kuvvet',
            muscleGroup: 'Göğüs',
            completedSets: 4,
            weightKg: 85,
            durationMin: 45,
            performedDate: '2026-11-22',
          },
        ],
        topRecords: [
          {
            title: 'Göğüs İtiş',
            maxWeightKg: 85,
            maxVolumeKg: 340,
          },
        ],
      },
    });
    expect(parsed.success).toBe(true);
  });

  it('validates FormCoachInputSchema and enforces medical disclaimer', () => {
    const bad = FormCoachInputSchema.safeParse({
      equipmentOrExercise: 'A',
      question: 'kısa',
      level: 'Orta',
    });
    expect(bad.success).toBe(false);

    const good = FormCoachInputSchema.safeParse({
      equipmentOrExercise: 'Leg Press Makinesi',
      question: 'Dizlerim içe kapanıyor, ayak yerleşimini nasıl düzeltirim?',
      level: 'Başlangıç',
      injuryNote: 'Hafif sağ diz hassasiyeti',
    });
    expect(good.success).toBe(true);

    const parsedResponse = FormCoachResponseSchema.parse({
      summary: 'Ayakları omuz genişliğinde yerleştirip dizleri ayak ucu yönünde tutun.',
      stepByStepCues: [
        'Ayakları platformun orta-üst bölümüne simetrik koyun.',
        'İniş fazında dizlerin içe dönmesini engelleyin.',
      ],
      commonMistakesToAvoid: [
        'Tepe noktada dizleri tamamen kilitlemek.',
        'Derin inişte kalçayı minderden kaldırmak.',
      ],
      breathingAndTempo: 'İnerken 2 saniye nefes alın, iterken nefes verin.',
      safetyWarning: 'Diz kapağında keskin batma olursa hareketi durdurun.',
      disclaimer: 'Genel rehber notudur.',
    });

    const sanitized = sanitizeFormCoachResponse(parsedResponse);
    expect(sanitized.disclaimer).toBe(DEFAULT_FORM_COACH_DISCLAIMER);
  });
});
