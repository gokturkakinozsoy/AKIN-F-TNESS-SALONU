import { sanitizeRoutineText } from '../../shared/schemas/workoutSchemas';
import type {
  GeneratedExercise,
  GeneratedWorkoutPlan,
  SharedRoutineDoc,
} from '../types/fitness';

const WEEK_SUFFIX_REGEX = /\s*(?:[-–—|•]\s*)?Hafta\s*(\d+)\b/i;

export function extractWeekNumberFromTitle(title: string): number | null {
  const match = title.match(WEEK_SUFFIX_REGEX);
  if (!match) return null;
  const parsed = Number(match[1]);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 52) return null;
  return parsed;
}

export function buildNextWeekTitle(title: string, targetWeek: number): string {
  const safeWeek = Math.max(1, Math.min(52, Math.round(targetWeek)));
  const cleanBase = title.replace(WEEK_SUFFIX_REGEX, '').trim();
  const suffix = ` - Hafta ${safeWeek}`;
  const maxBaseLen = Math.max(2, 120 - suffix.length);
  const trimmedBase = sanitizeRoutineText(cleanBase, maxBaseLen);
  return sanitizeRoutineText(`${trimmedBase}${suffix}`, 120);
}

/**
 * Set/tekrar veya süre kalıplarını kontrollü progressive overload mantığıyla ilerletir:
 * - "3x10" -> "3x12" (tekrar artışı)
 * - "3x12" -> "4x10 (+%2.5–5 yük)" (set + yük artışı)
 * - "4x10" -> "4x12" veya "4x12" -> "4x12 (+2.5 kg hedef)"
 * - "20 dk" -> "23 dk" (kardiyo süre artışı)
 */
export function progressSetOrRepPattern(text: string): {
  updated: string;
  changed: boolean;
} {
  let changed = false;

  // Pattern 1: "3x10", "3 x 12", "4×8-10"
  const setRepRegex = /(\b\d{1,2})\s*[x×]\s*(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?/i;
  if (setRepRegex.test(text)) {
    const updated = text.replace(
      setRepRegex,
      (_full, rawSets, rawRepStart, rawRepEnd) => {
        changed = true;
        const sets = Math.max(1, Math.min(8, Number(rawSets)));
        const repStart = Math.max(1, Math.min(40, Number(rawRepStart)));
        const repEnd = rawRepEnd ? Math.max(repStart, Number(rawRepEnd)) : null;

        if (repEnd !== null) {
          if (repEnd < 12) {
            return `${sets}x${repStart + 1}-${repEnd + 2}`;
          }
          if (sets < 4) {
            return `${sets + 1}x${Math.max(8, repStart - 2)}-${Math.max(10, repEnd - 2)} (+%2.5–5 yük)`;
          }
          return `${sets}x${repStart}-${repEnd} (+2.5 kg hedef)`;
        }

        if (repStart < 12) {
          const nextReps = Math.min(12, repStart + 2);
          return `${sets}x${nextReps}`;
        }
        if (sets < 4) {
          return `${sets + 1}x10 (+%2.5–5 yük)`;
        }
        return `${sets}x${repStart} (+2.5 kg hedef)`;
      }
    );
    return {
      updated: sanitizeRoutineText(updated, 300),
      changed,
    };
  }

  // Pattern 2: "3 set 10 tekrar"
  const turkishSetRegex = /(\b\d{1,2})\s*set\s*(\d{1,2})\s*tekrar/i;
  if (turkishSetRegex.test(text)) {
    const updated = text.replace(turkishSetRegex, (_full, rawSets, rawReps) => {
      changed = true;
      const sets = Math.max(1, Math.min(8, Number(rawSets)));
      const reps = Math.max(1, Math.min(40, Number(rawReps)));
      if (reps < 12) {
        return `${sets} set ${Math.min(12, reps + 2)} tekrar`;
      }
      if (sets < 4) {
        return `${sets + 1} set 10 tekrar (+%2.5–5 yük)`;
      }
      return `${sets} set ${reps} tekrar (+2.5 kg hedef)`;
    });
    return {
      updated: sanitizeRoutineText(updated, 300),
      changed,
    };
  }

  // Pattern 3: Duration in minutes like "20 dk" or "25 dakika"
  const durationRegex = /(\b\d{1,3})\s*(dk|dakika)\b/i;
  if (durationRegex.test(text)) {
    const updated = text.replace(durationRegex, (_full, rawMin, unit) => {
      changed = true;
      const mins = Math.max(1, Math.min(180, Number(rawMin)));
      const nextMins = mins <= 15 ? mins + 2 : Math.min(180, mins + 3);
      return `${nextMins} ${unit}`;
    });
    return {
      updated: sanitizeRoutineText(updated, 300),
      changed,
    };
  }

  return { updated: sanitizeRoutineText(text, 300), changed: false };
}

export function applyProgressiveOverloadToAiPlan(
  plan: GeneratedWorkoutPlan,
  explicitNextWeek?: number
): GeneratedWorkoutPlan {
  const currentWeek = extractWeekNumberFromTitle(plan.title) ?? 1;
  const targetWeek = Math.max(
    2,
    Math.min(52, explicitNextWeek ?? currentWeek + 1)
  );

  let anyExerciseProgressed = false;
  const nextExercises: GeneratedExercise[] = plan.exercises.map((ex) => {
    const progressed = progressSetOrRepPattern(ex.sets);
    if (progressed.changed) {
      anyExerciseProgressed = true;
    }
    const nextSets = progressed.changed
      ? progressed.updated
      : sanitizeRoutineText(`${ex.sets} (+2 tekrar veya +2.5 kg)`, 120);

    return {
      ...ex,
      sets: nextSets,
      safetyTip: sanitizeRoutineText(
        ex.safetyTip.includes('form')
          ? ex.safetyTip
          : `${ex.safetyTip} Yük artışında formu koruyun.`,
        240
      ),
    };
  });

  const nextSteps = plan.steps
    .map((step) => {
      const progressed = progressSetOrRepPattern(step);
      if (progressed.changed) return progressed.updated;
      return sanitizeRoutineText(step, 300);
    })
    .slice(0, 25);

  const overloadTag = `Hafta ${targetWeek} İlerleme Notu: Temel hareketlerde bir önceki haftaya göre +1–2 tekrar veya +%2.5–5 yük artışı hedefleyin; form bozulursa ağırlığı sabit tutun.`;
  if (
    nextSteps.length < 25 &&
    !nextSteps.some((s) => s.toLowerCase().includes('ilerleme notu'))
  ) {
    nextSteps.push(sanitizeRoutineText(overloadTag, 300));
  }

  const nextDuration = Math.min(
    600,
    Math.max(1, Math.round((Number(plan.durationMin) || 40) + (anyExerciseProgressed ? 5 : 3)))
  );

  return {
    ...plan,
    title: buildNextWeekTitle(plan.title, targetWeek),
    durationMin: nextDuration,
    description: sanitizeRoutineText(
      `${plan.description} (Hafta ${targetWeek} kademeli yükleme güncellemesi uygulandı.)`,
      360
    ),
    exercises: nextExercises,
    steps: nextSteps,
  };
}

export interface ProgressedRoutineDraft {
  title: string;
  durationMin: number;
  targetDays: number;
  category: SharedRoutineDoc['category'];
  goal: NonNullable<SharedRoutineDoc['goal']>;
  equipments: string[];
  steps: string[];
  weekNumber: number;
}

export function applyProgressiveOverloadToRoutine(
  routine: SharedRoutineDoc
): ProgressedRoutineDraft {
  const currentWeek =
    typeof routine.weekNumber === 'number' && routine.weekNumber >= 1
      ? routine.weekNumber
      : extractWeekNumberFromTitle(routine.title) ?? 1;
  const targetWeek = Math.max(2, Math.min(52, currentWeek + 1));

  let changedCount = 0;
  const progressedSteps = routine.steps
    .map((step) => {
      const result = progressSetOrRepPattern(step);
      if (result.changed) changedCount += 1;
      return result.updated;
    })
    .filter((s) => s.length > 0)
    .slice(0, 25);

  if (changedCount === 0 && progressedSteps.length > 0) {
    progressedSteps[0] = sanitizeRoutineText(
      `${progressedSteps[0]} (+%2.5–5 ağırlık veya +2 tekrar hedefi)`,
      300
    );
  }

  if (progressedSteps.length < 25) {
    const noteStep = sanitizeRoutineText(
      `Hafta ${targetWeek} Progressive Overload: Hareket formu bozulmadan son seti 1–2 tekrar artırın.`,
      300
    );
    if (
      !progressedSteps.some((s) =>
        s.toLowerCase().includes('progressive overload')
      )
    ) {
      progressedSteps.push(noteStep);
    }
  }

  const safeEquipments = (
    routine.equipments && routine.equipments.length >= 2
      ? routine.equipments
      : ['Serbest Ağırlıklar', 'Salon Genel Ekipman']
  )
    .map((eq) => sanitizeRoutineText(eq, 100))
    .filter(Boolean)
    .slice(0, 20);

  return {
    title: buildNextWeekTitle(routine.title, targetWeek),
    durationMin: Math.min(600, Math.max(1, Math.round(routine.durationMin + 5))),
    targetDays: Math.min(7, Math.max(1, Math.round(routine.targetDays))),
    category: routine.category,
    goal: routine.goal || 'form-koruma',
    equipments: safeEquipments,
    steps: progressedSteps,
    weekNumber: targetWeek,
  };
}
