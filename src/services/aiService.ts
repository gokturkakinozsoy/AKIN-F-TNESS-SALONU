import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AiFormCoachInput,
  AiFormCoachResponse,
  AiHistoryContext,
  DailyQuota,
  GeneratedWorkoutPlan,
  GoalId,
  LevelType,
} from '../types/fitness';
import { extractWeekNumberFromTitle } from '../utils/progressiveOverload';

export interface GenerateRoutineParams {
  goal: GoalId;
  level: LevelType;
  durationMin: number;
  targetDays: number;
  age?: number;
  focusArea: string;
  injuryConstraint: string;
  extraNotes: string;
  historyContext?: AiHistoryContext;
}

export async function fetchAiUsageStatus(user: User): Promise<DailyQuota | null> {
  const token = await user.getIdToken();
  const res = await fetch('/api/ai/usage-status', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as Partial<DailyQuota>;
  return {
    dailyLimit: data.dailyLimit ?? 20,
    usedToday: data.usedToday ?? 0,
    remaining: data.remaining ?? 0,
    isLimitReached: (data.remaining ?? 0) <= 0 || Boolean(data.isLimitReached),
    burstLimit: data.burstLimit,
    burstUsed: data.burstUsed,
    burstRemaining: data.burstRemaining,
    burstResetInSec: data.burstResetInSec,
  };
}

export class AiLimitReachedError extends Error {
  public readonly isDailyLimit: boolean;
  constructor(message: string, isDailyLimit = true) {
    super(message);
    this.name = 'AiLimitReachedError';
    this.isDailyLimit = isDailyLimit;
  }
}

export async function generateAiRoutinePlan(
  user: User,
  params: GenerateRoutineParams
): Promise<{ plan: GeneratedWorkoutPlan; usage?: DailyQuota }> {
  const idToken = await user.getIdToken();
  const payload: Record<string, unknown> = {
    goal: params.goal,
    level: params.level,
    durationMin: Number(params.durationMin) || 45,
    targetDays: Number(params.targetDays) || 3,
    focusArea: params.focusArea,
    injuryConstraint: params.injuryConstraint.trim(),
    extraNotes: params.extraNotes.trim(),
  };

  if (typeof params.age === 'number' && !Number.isNaN(params.age)) {
    payload.age = params.age;
  }

  if (params.historyContext) {
    payload.historyContext = params.historyContext;
  }

  const response = await fetch('/api/ai/generate-routine', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (response.status === 401) {
    throw new Error(
      data.error || 'Yapay zekâ özelliğini kullanabilmek için lütfen giriş yapın.'
    );
  }

  if (response.status === 429) {
    const isDailyLimit = data.code === 'DAILY_LIMIT_EXCEEDED';
    throw new AiLimitReachedError(
      data.error ||
        (isDailyLimit
          ? 'Günlük 20 olan yapay zekâ istek hakkınız dolmuştur. Yeni haklarınız yarın sıfırlanacaktır.'
          : 'Kısa sürede çok fazla istek gönderdiniz. Lütfen kısa bir süre bekleyip tekrar deneyin.'),
      isDailyLimit
    );
  }

  if (!response.ok || !data.plan) {
    throw new Error(data.error || 'Antrenman planı oluşturulamadı.');
  }

  return {
    plan: data.plan as GeneratedWorkoutPlan,
    usage: data.usage
      ? {
          dailyLimit: data.usage.dailyLimit ?? 20,
          usedToday: data.usage.usedToday ?? 0,
          remaining: data.usage.remaining ?? 0,
          isLimitReached: (data.usage.remaining ?? 0) <= 0,
          burstLimit: data.usage.burstLimit,
          burstUsed: data.usage.burstUsed,
          burstRemaining: data.usage.burstRemaining,
        }
      : undefined,
  };
}

export async function saveAiPlanAsDraft(
  user: User,
  plan: GeneratedWorkoutPlan
): Promise<void> {
  const routineId = `routine_${Date.now()}`;
  const docPath = `sharedRoutines/${routineId}`;
  const authorName = user.displayName || user.email?.split('@')[0] || 'Üye';
  const inferredWeek = extractWeekNumberFromTitle(plan.title);

  try {
    const payload: Record<string, unknown> = {
      userId: user.uid,
      authorName: authorName.slice(0, 100),
      title: plan.title.slice(0, 120),
      durationMin: Number(plan.durationMin) || 45,
      targetDays: Number(plan.targetDays) || 3,
      category: plan.category || 'Kuvvet',
      equipments: (plan.equipments || [])
        .map((eq) => String(eq).trim().slice(0, 100))
        .filter(Boolean)
        .slice(0, 20),
      steps: (plan.steps || [])
        .map((st) => String(st).trim().slice(0, 300))
        .filter(Boolean)
        .slice(0, 25),
      status: 'taslak',
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (inferredWeek && inferredWeek >= 1 && inferredWeek <= 52) {
      payload.weekNumber = inferredWeek;
    }

    await setDoc(doc(db, 'sharedRoutines', routineId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }
}

export async function askAiFormCoach(
  user: User,
  input: AiFormCoachInput
): Promise<{ answer: AiFormCoachResponse; usage?: DailyQuota }> {
  const idToken = await user.getIdToken();
  const response = await fetch('/api/ai/form-coach', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      equipmentOrExercise: input.equipmentOrExercise.trim(),
      question: input.question.trim(),
      level: input.level,
      injuryNote: (input.injuryNote || '').trim(),
    }),
  });

  const data = await response.json();

  if (response.status === 401) {
    throw new Error(
      data.error || 'AI Form Koçunu kullanabilmek için lütfen giriş yapın.'
    );
  }

  if (response.status === 429) {
    const isDailyLimit = data.code === 'DAILY_LIMIT_EXCEEDED';
    throw new AiLimitReachedError(
      data.error || 'Yapay zekâ kullanım limitine ulaşıldı. Lütfen daha sonra tekrar deneyin.',
      isDailyLimit
    );
  }

  if (!response.ok || !data.answer) {
    throw new Error(data.error || 'AI Form Koçu yanıtı alınamadı.');
  }

  return {
    answer: data.answer as AiFormCoachResponse,
    usage: data.usage
      ? {
          dailyLimit: data.usage.dailyLimit ?? 20,
          usedToday: data.usage.usedToday ?? 0,
          remaining: data.usage.remaining ?? 0,
          isLimitReached: (data.usage.remaining ?? 0) <= 0,
          burstLimit: data.usage.burstLimit,
          burstUsed: data.usage.burstUsed,
          burstRemaining: data.usage.burstRemaining,
        }
      : undefined,
  };
}

export function formatAiPlanForClipboard(plan: GeneratedWorkoutPlan): string {
  const exercisesText = (plan.exercises || [])
    .map(
      (ex, i) =>
        `${i + 1}. ${ex.name} (${ex.sets})\n   • Hedef: ${ex.targetMuscle}\n   • Nasıl Yapılır: ${ex.howTo}\n   • Güvenlik: ${ex.safetyTip}`
    )
    .join('\n\n');

  const equipmentsText = (plan.equipments || []).map((eq) => `• ${eq}`).join('\n');
  const stepsText = (plan.steps || []).join('\n');

  return `🏋️ ${plan.title}
Kategori: ${plan.category} · Seviye: ${plan.level}
⏱️ Süre: ${plan.durationMin} dakika · 📅 Haftalık: ${plan.targetDays} gün

Açıklama:
${plan.description}

Kullanılacak Salon İstasyonları:
${equipmentsText}

Egzersizler:
${exercisesText}

Uygulama Adımları:
${stepsText}

🔥 Isınma: ${plan.warmupTip}
🧘 Soğuma: ${plan.cooldownTip}

📍 Akın Fitness Salonu Akıllı Antrenman Planı Rehberi`;
}
