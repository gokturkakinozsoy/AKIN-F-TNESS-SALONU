import { describe, expect, it } from 'vitest';
import {
  PreRegistrationFormSchema,
  RegisterFormSchema,
  SharedRoutineFormSchema,
  sanitizeRoutineText,
} from '../../shared/schemas/workoutSchemas';
import {
  applyWorkoutInjurySafetyFilter,
  DEFAULT_WORKOUT_MEDICAL_DISCLAIMER,
  GeneratedWorkoutPlanSchema,
  GenerateRoutineInputSchema,
  type ValidatedWorkoutPlan,
} from '../../api/_lib/aiSchemas';

function makeBasePlan(overrides?: Partial<ValidatedWorkoutPlan>): ValidatedWorkoutPlan {
  return {
    title: 'Güç ve Dayanıklılık Rotası',
    category: 'Kuvvet',
    durationMin: 45,
    targetDays: 3,
    level: 'Orta',
    description: 'Tüm vücut kuvvet ve dayanıklılığı dengeli biçimde geliştiren salon programı.',
    warmupTip: '5 dakika hafif tempo bisiklet ve dinamik eklem mobilitesi ile başlayın.',
    cooldownTip: 'Antrenman sonunda 5 dakika derin nefes ve statik esneme yapın.',
    equipments: ['Biyomekanik Chest Press', 'Lat Pulldown'],
    exercises: [
      {
        name: 'Biyomekanik Chest Press',
        targetMuscle: 'Göğüs',
        sets: '3 set x 10 tekrar · 60 sn dinlenme',
        howTo: 'Sırtınızı mindere yaslayarak kolları göğüs hizasından kontrollü itin.',
        safetyTip: 'Omuzları yukarı çekmeden skapulaları sabit tutun.',
      },
    ],
    steps: [
      '5 dakika kontrollü ısınma ile nabzı hazırlayın.',
      'Ana istasyonlarda nefes kontrolünü koruyarak setleri tamamlayın.',
      'Soğuma ve esneme ile antrenmanı bitirin.',
    ],
    disclaimer: DEFAULT_WORKOUT_MEDICAL_DISCLAIMER,
    ...overrides,
  };
}

describe('Shared Workout & Auth Zod Schemas', () => {
  it('sanitizeRoutineText removes control characters, angle brackets and backticks', () => {
    const dirty = '  Göğüs\u0000 <script>alert(1)</script> `Test`   Programı  ';
    expect(sanitizeRoutineText(dirty, 80)).toBe('Göğüs script alert(1) /script Test Programı');
    expect(sanitizeRoutineText('Çok uzun metin denemesi', 8)).toBe('Çok uzun');
  });

  it('SharedRoutineFormSchema validates valid payload and rejects fewer than 2 equipments', () => {
    const valid = SharedRoutineFormSchema.safeParse({
      title: 'Üst Vücut Güç',
      durationMin: 45,
      targetDays: 3,
      category: 'Kuvvet',
      goal: 'kas-gelistirme',
      equipments: ['Chest Press', 'Lat Pulldown'],
      steps: ['5 dk ısınma yapın.', '3 set göğüs pres uygulayın.'],
    });
    expect(valid.success).toBe(true);

    const invalid = SharedRoutineFormSchema.safeParse({
      title: 'A',
      durationMin: 0,
      targetDays: 3,
      category: 'Kuvvet',
      goal: 'kas-gelistirme',
      equipments: ['Chest Press'],
      steps: ['Tek adım'],
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const messages = invalid.error.issues.map((i) => i.message);
      expect(messages).toContain('Antrenman adı en az 2 karakter olmalıdır.');
      expect(messages).toContain('En az 2 spor aleti ekleyin.');
      expect(messages).toContain('En az 2 antrenman adımı yazın.');
    }
  });

  it('PreRegistrationFormSchema requires valid phone and KVKK consent', () => {
    const invalid = PreRegistrationFormSchema.safeParse({
      fullName: 'Ali Yılmaz',
      phone: '0532',
      email: 'hatali-email',
      goal: 'baslangic',
      level: 'Başlangıç',
      preferredTime: 'Akşam (17:00 - 21:00)',
      kvkkConsent: false,
    });
    expect(invalid.success).toBe(false);

    const valid = PreRegistrationFormSchema.safeParse({
      fullName: 'Ali Yılmaz',
      phone: '0532 111 22 33',
      email: '',
      goal: 'baslangic',
      level: 'Başlangıç',
      preferredTime: 'Akşam (17:00 - 21:00)',
      kvkkConsent: true,
    });
    expect(valid.success).toBe(true);
  });

  it('RegisterFormSchema enforces minimum password length of 8 and KVKK consent', () => {
    const weak = RegisterFormSchema.safeParse({
      name: 'Ayşe Demir',
      email: 'ayse@example.com',
      password: '123',
      consent: false,
    });
    expect(weak.success).toBe(false);
    if (!weak.success) {
      const messages = weak.error.issues.map((i) => i.message);
      expect(messages).toContain('Şifre en az 8 karakter olmalıdır.');
      expect(messages).toContain('Devam etmek için aydınlatma metni onay kutusunu işaretleyin.');
    }
  });
});

describe('AI Schemas & Deterministic Injury Safety Filter', () => {
  it('GenerateRoutineInputSchema enforces age and duration limits', () => {
    const badInput = GenerateRoutineInputSchema.safeParse({
      goal: 'kas-gelistirme',
      level: 'Orta',
      durationMin: 5,
      targetDays: 9,
      age: 10,
      focusArea: 'Göğüs',
    });
    expect(badInput.success).toBe(false);

    const goodInput = GenerateRoutineInputSchema.safeParse({
      goal: 'kas-gelistirme',
      level: 'Orta',
      durationMin: 45,
      targetDays: 3,
      age: 29,
      focusArea: 'Göğüs <script>',
      injuryConstraint: 'Sağ diz menisküs hassasiyeti',
    });
    expect(goodInput.success).toBe(true);
    if (goodInput.success) {
      expect(goodInput.data.focusArea).toBe('Göğüs script');
    }
  });

  it('replaces risky knee exercises/steps/equipments when injuryConstraint includes diz/menisküs', () => {
    const riskyPlan = makeBasePlan({
      warmupTip: '5 dakika hızlı koşu bandı ve box jump ile ısının.',
      equipments: ['Leg Extension Makinesi', 'Chest Press'],
      exercises: [
        {
          name: 'Barbell Squat',
          targetMuscle: 'Ön Bacak',
          sets: '4 set x 10 tekrar',
          howTo: 'Derin çömelme yaparak dizleri öne itin.',
          safetyTip: 'Sırtı dik tutun.',
        },
      ],
      steps: [
        'Isınma sonrası 3 set Lunge ve sıçrama yapın.',
        'Soğuma ile bitirin.',
      ],
      disclaimer: 'Genel bilgilendirme metnidir.',
    });

    const result = applyWorkoutInjurySafetyFilter(
      riskyPlan,
      'Sol diz menisküs hassasiyeti var'
    );

    expect(result.triggered).toBe(true);
    expect(result.matchedConstraints).toContain('knee');
    expect(result.replacementsCount).toBeGreaterThanOrEqual(3);
    expect(result.plan.exercises[0].name).toContain('Diz Dostu');
    expect(result.plan.equipments).not.toContain('Leg Extension Makinesi');
    expect(result.plan.steps[0]).not.toMatch(/lunge|sıçrama/i);
    expect(result.plan.warmupTip).not.toMatch(/koşu|box jump/i);
    expect(result.plan.disclaimer.toLowerCase()).toContain('tıbbi tavsiye');
  });

  it('replaces risky lower-back, shoulder and hypertension movements deterministically', () => {
    const backPlan = makeBasePlan({
      exercises: [
        {
          name: 'Barbell Deadlift',
          targetMuscle: 'Alt Sırt',
          sets: '3 set x 8 tekrar',
          howTo: 'Halteri yerden kontrollü kaldırın.',
          safetyTip: 'Beli bükmeyin.',
        },
      ],
    });
    const backRes = applyWorkoutInjurySafetyFilter(backPlan, 'Bel fıtığı başlangıcı');
    expect(backRes.triggered).toBe(true);
    expect(backRes.matchedConstraints).toContain('back');
    expect(backRes.plan.exercises[0].name).toContain('Bel Korumalı');

    const shoulderPlan = makeBasePlan({
      exercises: [
        {
          name: 'Overhead Press',
          targetMuscle: 'Omuz',
          sets: '3 set x 10 tekrar',
          howTo: 'Ağırlığı baş üzerine itin.',
          safetyTip: 'Dirsekleri kilitlemeyin.',
        },
      ],
    });
    const shoulderRes = applyWorkoutInjurySafetyFilter(shoulderPlan, 'Omuz impingement');
    expect(shoulderRes.triggered).toBe(true);
    expect(shoulderRes.matchedConstraints).toContain('shoulder');
    expect(shoulderRes.plan.exercises[0].name).toContain('Omuz Dostu');

    const bpPlan = makeBasePlan({
      exercises: [
        {
          name: 'HIIT Sprint Interval',
          targetMuscle: 'Kardiyo',
          sets: '10 tur',
          howTo: 'Maksimal depar atın.',
          safetyTip: 'Dinlenme aralıklarına uyun.',
        },
      ],
    });
    const bpRes = applyWorkoutInjurySafetyFilter(bpPlan, 'Yüksek tansiyon');
    expect(bpRes.triggered).toBe(true);
    expect(bpRes.matchedConstraints).toContain('cardio_bp');
    expect(bpRes.plan.exercises[0].name).toContain('Orta Tempo');
  });

  it('injects default medical disclaimer when omitted in GeneratedWorkoutPlanSchema', () => {
    const parsed = GeneratedWorkoutPlanSchema.parse({
      title: 'Temel Adaptasyon',
      category: 'Isınma',
      durationMin: 30,
      targetDays: 3,
      level: 'Başlangıç',
      description: 'Yeni başlayanlar için güvenli salon adaptasyon programı.',
      warmupTip: '5 dakika yavaş yürüyüş yapın.',
      cooldownTip: '5 dakika hafif esneme yapın.',
      equipments: ['Koşu Bandı', 'Mobilite Matı'],
      exercises: [
        {
          name: 'Koşu Bandı Yürüyüşü',
          targetMuscle: 'Kardiyovasküler',
          sets: '15 dk',
          howTo: 'Dik duruşla sabit tempoda yürüyün.',
          safetyTip: 'Yan tutamaklara yaslanmayın.',
        },
      ],
      steps: ['5 dk ısınma yürüyüşü.', '15 dk ana tempo ve 5 dk soğuma.'],
    });
    expect(parsed.disclaimer).toBe(DEFAULT_WORKOUT_MEDICAL_DISCLAIMER);
  });
});
