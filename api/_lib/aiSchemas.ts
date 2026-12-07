import { z } from 'zod';

export const ALLOWED_GOALS = [
  'baslangic',
  'kilo-verme',
  'kas-gelistirme',
  'form-koruma',
] as const;

export const ALLOWED_LEVELS = ['Başlangıç', 'Orta', 'İleri'] as const;

export const ALLOWED_CATEGORIES = [
  'Isınma',
  'Kardiyo',
  'Kuvvet',
  'Esneklik',
] as const;

export const DEFAULT_WORKOUT_MEDICAL_DISCLAIMER =
  'Bu antrenman planı genel bilgilendirme amaçlıdır ve tıbbi tavsiye yerine geçmez. Ağrı, sakatlık veya kronik sağlık sorununuz varsa başlamadan önce hekime ya da fizyoterapiste danışın.';

export const DEFAULT_FORM_COACH_DISCLAIMER =
  'Bu teknik form rehberi bilgilendirme amaçlıdır ve tıbbi tavsiye ya da birebir fizyoterapi muayenesi yerine geçmez. Keskin ağrı hissederseniz hareketi hemen durdurup salon antrenörünüze veya hekime danışın.';

export function sanitizeUserText(input: string, maxLength: number): string {
  return input
    .replace(/[\u0000-\u001F\u007F<>`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export const GenerateRoutineInputSchema = z
  .object({
    goal: z.enum(ALLOWED_GOALS),
    level: z.enum(ALLOWED_LEVELS),
    durationMin: z.coerce
      .number()
      .int('Antrenman süresi tam sayı olmalıdır.')
      .min(15, 'Antrenman süresi en az 15 dakika olmalıdır.')
      .max(120, 'Antrenman süresi en fazla 120 dakika olabilir.'),
    targetDays: z.coerce
      .number()
      .int('Haftalık antrenman sıklığı tam sayı olmalıdır.')
      .min(1, 'Haftalık antrenman sıklığı en az 1 gün olmalıdır.')
      .max(7, 'Haftalık antrenman sıklığı en fazla 7 gün olabilir.'),
    age: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : val),
      z.coerce
        .number()
        .int('Yaş bilgisi tam sayı olmalıdır.')
        .min(13, 'Güvenlik gereği yaş en az 13 olmalıdır.')
        .max(95, 'Yaş en fazla 95 olabilir.')
        .optional()
    ),
    focusArea: z
      .string()
      .transform((val) => sanitizeUserText(val, 80))
      .refine((val) => val.length >= 2 && val.length <= 80, {
        message: 'Odak kas grubu 2 ile 80 karakter arasında olmalıdır.',
      }),
    injuryConstraint: z
      .string()
      .max(400, 'Sakatlık / sağlık kısıtı alanı en fazla 400 karakter olabilir.')
      .transform((val) => sanitizeUserText(val, 300))
      .optional()
      .default(''),
    extraNotes: z
      .string()
      .max(400, 'Özel not alanı en fazla 400 karakter olabilir.')
      .transform((val) => sanitizeUserText(val, 300))
      .optional()
      .default(''),
    historyContext: z
      .object({
        totalSessions: z.coerce.number().int().min(0).max(5000).default(0),
        currentStreakDays: z.coerce.number().int().min(0).max(365).default(0),
        latestWeightKg: z.coerce.number().min(20).max(400).optional(),
        recentWorkouts: z
          .array(
            z.object({
              title: z.string().transform((v) => sanitizeUserText(v, 100)),
              category: z.enum(ALLOWED_CATEGORIES),
              muscleGroup: z
                .string()
                .transform((v) => sanitizeUserText(v, 40))
                .optional(),
              completedSets: z.coerce.number().int().min(1).max(100),
              weightKg: z.coerce.number().min(0).max(1000),
              durationMin: z.coerce.number().int().min(1).max(600),
              performedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            })
          )
          .max(10)
          .default([]),
        topRecords: z
          .array(
            z.object({
              title: z.string().transform((v) => sanitizeUserText(v, 100)),
              maxWeightKg: z.coerce.number().min(0).max(1000),
              maxVolumeKg: z.coerce.number().min(0).max(100000),
            })
          )
          .max(8)
          .default([]),
      })
      .optional(),
  })
  .strict();

export type ValidatedRoutineInput = z.infer<typeof GenerateRoutineInputSchema>;

const boundedString = (minLen: number, maxLen: number) =>
  z
    .string()
    .transform((val) => sanitizeUserText(val, maxLen))
    .refine((val) => val.length >= minLen, {
      message: `Metin alanı en az ${minLen} karakter içermelidir.`,
    });

export const GeneratedExerciseSchema = z.object({
  name: boundedString(2, 120),
  targetMuscle: boundedString(2, 120),
  sets: boundedString(2, 80),
  howTo: boundedString(5, 350),
  safetyTip: boundedString(5, 300),
});

export const GeneratedWorkoutPlanSchema = z.object({
  title: boundedString(3, 120),
  category: z.enum(ALLOWED_CATEGORIES),
  durationMin: z.number().int().min(15).max(180),
  targetDays: z.number().int().min(1).max(7),
  level: z.enum(ALLOWED_LEVELS),
  description: boundedString(10, 600),
  warmupTip: boundedString(5, 300),
  cooldownTip: boundedString(5, 300),
  equipments: z.array(boundedString(2, 100)).min(2).max(20),
  exercises: z.array(GeneratedExerciseSchema).min(1).max(10),
  steps: z.array(boundedString(5, 300)).min(2).max(25),
  disclaimer: boundedString(15, 320)
    .optional()
    .default(DEFAULT_WORKOUT_MEDICAL_DISCLAIMER),
});

export type ValidatedWorkoutPlan = z.infer<typeof GeneratedWorkoutPlanSchema>;

interface InjuryFilterProfile {
  id: string;
  constraintPattern: RegExp;
  riskyMovementPattern: RegExp;
  safeExercise: z.infer<typeof GeneratedExerciseSchema>;
  safeStep: string;
  safeEquipment: string;
  warmupWarning: string;
}

const INJURY_SAFETY_PROFILES: InjuryFilterProfile[] = [
  {
    id: 'knee',
    constraintPattern: /(diz|menisküs|meniskus|çapraz|capraz|patella|kıkırdak|kikirdak)/i,
    riskyMovementPattern:
      /(squat|çömel|comel|lunge|komando|leg extension|box jump|sıçra|sicra|zıpla|zipla|plyo|depar|sprint|koşu|kosu|step-?up)/i,
    safeExercise: {
      name: 'Oturarak Üst Vücut Kablo Çekişi (Diz Dostu)',
      targetMuscle: 'Sırt ve Üst Vücut (Diz Eklemine Yüksüz)',
      sets: '3 set x 12 tekrar · 60 sn dinlenme',
      howTo:
        'Oturma sehpasında dizleri 90 derecede sabit tutarak ayakları yere düz basın ve kablo kolunu kontrollü çekin.',
      safetyTip:
        'Diz hassasiyeti nedeniyle yüksek darbeli veya diz eklemini zorlayan hareket yerine güvenli oturarak istasyon seçildi.',
    },
    safeStep:
      'Diz eklemine darbe veya yüksek bükülme yükü bindirmeden kontrollü, oturarak veya destekli istasyonla devam edin.',
    safeEquipment: 'Dual Adjustable Pulley (Oturarak İstasyon)',
    warmupWarning: 'Diz eklemini zorlamadan düz zeminde hafif mobilite ile ısının.',
  },
  {
    id: 'back',
    constraintPattern: /(bel|fıtık|fitik|omurga|skolyoz|lumbago|disk)/i,
    riskyMovementPattern:
      /(deadlift|good morning|barbell row|bent.?over|t-?bar|mekik|sit-?up|russian twist|hyperextension)/i,
    safeExercise: {
      name: 'Sırt Destekli Makine Göğüs İtişi (Bel Korumalı)',
      targetMuscle: 'Göğüs ve Ön Omuz (Omurga Destekli)',
      sets: '3 set x 12 tekrar · 60 sn dinlenme',
      howTo:
        'Sırtınızı ve belinizi makine minderine tam yaslayın; nötr omurgayı bozmadan kolları kontrollü itin.',
      safetyTip:
        'Bel ve omurga hassasiyeti nedeniyle öne eğilme ve serbest yük bindiren hareketler yerine sırt destekli makine uygulandı.',
    },
    safeStep:
      'Omurgayı nötr tutarak sırt minderine tam temas eden destekli makine çalışması ile devam edin.',
    safeEquipment: 'Biyomekanik Chest Press (Sırt Destekli)',
    warmupWarning: 'Ani bel rotasyonlarından kaçınarak kontrollü nefes ve kor stabilizasyonu ile ısının.',
  },
  {
    id: 'shoulder',
    constraintPattern: /(omuz|rotator|impingement|klavikula|köprücük|koprucuk)/i,
    riskyMovementPattern:
      /(overhead press|shoulder press|military press|arnold press|enseye|behind.?the.?neck|upright row|dips|şınav|sinav)/i,
    safeExercise: {
      name: 'Nötr Tutuş Yatay Kablo Çekişi (Omuz Dostu)',
      targetMuscle: 'Orta Sırt ve Arka Omuz (Düşük Eklem Stresi)',
      sets: '3 set x 12 tekrar · 60 sn dinlenme',
      howTo:
        'Dirsekleri omuz hizasının altında ve gövdeye yakın tutarak ağırlığı göğüs hizasına doğru kontrollü çekin.',
      safetyTip:
        'Omuz sıkışmasını önlemek için baş üstü itişler çıkarıldı ve omuz hizası altı nötr açı korundu.',
    },
    safeStep:
      'Kolları omuz hizasının üzerine çıkarmadan nötr tutuşlu yatay çekiş veya alt vücut egzersiziyle devam edin.',
    safeEquipment: 'Leg Press ve Nötr Kablo İstasyonu',
    warmupWarning: 'Omuzları baş üstüne zorlamadan hafif skapular aktivasyon ile ısının.',
  },
  {
    id: 'cardio_bp',
    constraintPattern: /(tansiyon|hipertansiyon|kalp|çarpıntı|carpinti|nefes dar)/i,
    riskyMovementPattern: /(hiit|sprint|depar|tabata|maksimal|max effort|valsalva)/i,
    safeExercise: {
      name: 'Ritim Kontrollü Orta Tempo Yürüyüş / Kürek',
      targetMuscle: 'Kardiyovasküler Dayanıklılık (Düşük-Orta Nabız)',
      sets: '15 dk sürekli · Konuşma temposunda',
      howTo:
        'Düz zeminde nefesinizi tutmadan rahat konuşabileceğiniz tempoda ilerleyin; düzenli burun-ağız nefesi koruyun.',
      safetyTip:
        'Ani tansiyon ve nabız sıçramasını önlemek için yüksek yoğunluklu aralıklar yerine dengeli tempo seçildi.',
    },
    safeStep:
      'Nefesinizi kesinlikle tutmadan, düzenli solunum eşliğinde orta tempoda kontrollü çalışmaya devam edin.',
    safeEquipment: 'Koşu Bandı (Eğimsiz Sabit Tempo)',
    warmupWarning: 'Nabzı kademeli yükselten 6-8 dakikalık yavaş yürüyüş ile başlayın.',
  },
];

export interface SafetyFilterResult {
  plan: ValidatedWorkoutPlan;
  triggered: boolean;
  replacementsCount: number;
  matchedConstraints: string[];
}

/**
 * AI tarafından üretilen antrenman planını kullanıcının bildirdiği sakatlık/sağlık
 * kısıtlarına karşı belirlenimci (deterministic) kural filtresinden geçirir.
 */
export function applyWorkoutInjurySafetyFilter(
  plan: ValidatedWorkoutPlan,
  injuryConstraint: string
): SafetyFilterResult {
  const normalizedConstraint = (injuryConstraint || '').trim();
  const matchedProfiles = normalizedConstraint
    ? INJURY_SAFETY_PROFILES.filter((profile) =>
        profile.constraintPattern.test(normalizedConstraint)
      )
    : [];

  let replacementsCount = 0;
  let nextExercises = [...plan.exercises];
  let nextSteps = [...plan.steps];
  let nextEquipments = [...plan.equipments];
  let nextWarmup = plan.warmupTip;

  for (const profile of matchedProfiles) {
    nextExercises = nextExercises.map((ex) => {
      const combinedText = `${ex.name} ${ex.howTo} ${ex.targetMuscle}`;
      if (profile.riskyMovementPattern.test(combinedText)) {
        replacementsCount += 1;
        return profile.safeExercise;
      }
      return ex;
    });

    nextSteps = nextSteps.map((step) => {
      if (profile.riskyMovementPattern.test(step)) {
        replacementsCount += 1;
        return profile.safeStep;
      }
      return step;
    });

    nextEquipments = nextEquipments.map((eq) => {
      if (profile.riskyMovementPattern.test(eq)) {
        replacementsCount += 1;
        return profile.safeEquipment;
      }
      return eq;
    });

    if (profile.riskyMovementPattern.test(nextWarmup)) {
      replacementsCount += 1;
      nextWarmup = profile.warmupWarning;
    }
  }

  // Aynı ekipman adlarını temizle ve minimum 2 ekipman koşulunu koru
  const uniqueEquipments = Array.from(new Set(nextEquipments));
  if (uniqueEquipments.length < 2) {
    uniqueEquipments.push('Esneme ve Mobilite Matı');
  }

  const disclaimer =
    plan.disclaimer && plan.disclaimer.toLowerCase().includes('tıbbi tavsiye')
      ? plan.disclaimer
      : DEFAULT_WORKOUT_MEDICAL_DISCLAIMER;

  return {
    plan: {
      ...plan,
      warmupTip: nextWarmup,
      equipments: uniqueEquipments.slice(0, 20),
      exercises: nextExercises,
      steps: nextSteps,
      disclaimer,
    },
    triggered: matchedProfiles.length > 0 && replacementsCount > 0,
    replacementsCount,
    matchedConstraints: matchedProfiles.map((p) => p.id),
  };
}

export const ALLOWED_MEAL_TYPES = [
  'Kahvaltı',
  'Öğle',
  'Akşam',
  'Ara Öğün',
] as const;

export const ALLOWED_DIET_PREFS = [
  'Dengeli',
  'Yüksek Protein',
  'Vejetaryen',
  'Ekonomik & Pratik',
] as const;

export const NutritionAdviceInputSchema = z
  .object({
    goal: z.enum(ALLOWED_GOALS),
    weightKg: z.coerce
      .number()
      .min(30, 'Kilo en az 30 kg olmalıdır.')
      .max(250, 'Kilo en fazla 250 kg olabilir.'),
    heightCm: z.coerce
      .number()
      .int('Boy tam sayı olmalıdır.')
      .min(120, 'Boy en az 120 cm olmalıdır.')
      .max(230, 'Boy en fazla 230 cm olabilir.'),
    dailyCalorieTarget: z.coerce
      .number()
      .int()
      .min(1000, 'Günlük kalori hedefi en az 1000 kcal olmalıdır.')
      .max(6000, 'Günlük kalori hedefi en fazla 6000 kcal olabilir.'),
    proteinTargetG: z.coerce.number().int().min(20).max(500),
    carbsTargetG: z.coerce.number().int().min(20).max(900),
    fatTargetG: z.coerce.number().int().min(10).max(300),
    dietaryPreference: z.enum(ALLOWED_DIET_PREFS).default('Dengeli'),
    allergyOrNote: z
      .string()
      .max(300, 'Beslenme notu en fazla 300 karakter olabilir.')
      .transform((val) => sanitizeUserText(val, 240))
      .optional()
      .default(''),
  })
  .strict();

export type ValidatedNutritionAdviceInput = z.infer<
  typeof NutritionAdviceInputSchema
>;

export const GeneratedNutritionMealSchema = z.object({
  mealType: z.enum(ALLOWED_MEAL_TYPES),
  title: boundedString(2, 100),
  portionLabel: boundedString(2, 80),
  description: boundedString(5, 240),
  calories: z.number().int().min(40).max(3000),
  proteinG: z.number().int().min(0).max(250),
  carbsG: z.number().int().min(0).max(400),
  fatG: z.number().int().min(0).max(200),
});

export const GeneratedNutritionAdviceSchema = z.object({
  strategySummary: boundedString(10, 500),
  hydrationTip: boundedString(5, 250),
  prePostWorkoutTip: boundedString(5, 300),
  sampleMeals: z.array(GeneratedNutritionMealSchema).min(3).max(5),
  disclaimer: boundedString(15, 300),
});

export type ValidatedNutritionAdvice = z.infer<
  typeof GeneratedNutritionAdviceSchema
>;

export const FormCoachInputSchema = z
  .object({
    equipmentOrExercise: z
      .string()
      .transform((val) => sanitizeUserText(val, 100))
      .refine((val) => val.length >= 2 && val.length <= 100, {
        message: 'Ekipman veya hareket adı 2 ile 100 karakter arasında olmalıdır.',
      }),
    question: z
      .string()
      .transform((val) => sanitizeUserText(val, 400))
      .refine((val) => val.length >= 5 && val.length <= 400, {
        message: 'Form sorusu en az 5, en fazla 400 karakter olmalıdır.',
      }),
    level: z.enum(ALLOWED_LEVELS).default('Orta'),
    injuryNote: z
      .string()
      .max(300, 'Sakatlık/hassasiyet notu en fazla 300 karakter olabilir.')
      .transform((val) => sanitizeUserText(val, 240))
      .optional()
      .default(''),
  })
  .strict();

export type ValidatedFormCoachInput = z.infer<typeof FormCoachInputSchema>;

export const FormCoachResponseSchema = z.object({
  summary: boundedString(10, 500),
  stepByStepCues: z.array(boundedString(5, 240)).min(2).max(6),
  commonMistakesToAvoid: z.array(boundedString(5, 240)).min(2).max(5),
  breathingAndTempo: boundedString(5, 280),
  safetyWarning: boundedString(5, 320),
  disclaimer: boundedString(15, 320)
    .optional()
    .default(DEFAULT_FORM_COACH_DISCLAIMER),
});

export type ValidatedFormCoachResponse = z.infer<typeof FormCoachResponseSchema>;

export function sanitizeFormCoachResponse(
  raw: ValidatedFormCoachResponse
): ValidatedFormCoachResponse {
  const disclaimer =
    raw.disclaimer && raw.disclaimer.toLowerCase().includes('tıbbi tavsiye')
      ? raw.disclaimer
      : DEFAULT_FORM_COACH_DISCLAIMER;
  return {
    ...raw,
    disclaimer,
  };
}

