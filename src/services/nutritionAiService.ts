import type { User } from 'firebase/auth';
import type {
  AiNutritionAdvice,
  DailyQuota,
  DietaryPreference,
  GoalId,
} from '../types/fitness';

export interface RequestAiNutritionParams {
  user: User;
  goal: GoalId;
  weightKg: number;
  heightCm: number;
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  dietaryPreference: DietaryPreference;
  allergyOrNote?: string;
}

export async function fetchAiNutritionAdvice(
  params: RequestAiNutritionParams
): Promise<{ advice: AiNutritionAdvice; usage?: DailyQuota }> {
  const idToken = await params.user.getIdToken();
  const response = await fetch('/api/ai/nutrition-advice', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      goal: params.goal,
      weightKg: params.weightKg,
      heightCm: params.heightCm,
      dailyCalorieTarget: params.dailyCalorieTarget,
      proteinTargetG: params.proteinTargetG,
      carbsTargetG: params.carbsTargetG,
      fatTargetG: params.fatTargetG,
      dietaryPreference: params.dietaryPreference,
      allergyOrNote: params.allergyOrNote || '',
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    advice?: AiNutritionAdvice;
    usage?: DailyQuota;
    error?: string;
  };

  if (!response.ok || !data.advice) {
    throw new Error(
      data.error ||
        'Yapay zekâ beslenme önerisi alınırken beklenmeyen bir hata oluştu.'
    );
  }

  return {
    advice: data.advice,
    usage: data.usage,
  };
}
