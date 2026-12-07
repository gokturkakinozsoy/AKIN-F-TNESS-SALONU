import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useQueryClient } from '@tanstack/react-query';
import { db } from '../firebase';
import {
  AiLimitReachedError,
  askAiFormCoach,
  fetchAiUsageStatus,
  formatAiPlanForClipboard,
  generateAiRoutinePlan,
  saveAiPlanAsDraft,
} from '../services/aiService';
import type {
  AiFormCoachResponse,
  AiHistoryContext,
  DailyQuota,
  GeneratedWorkoutPlan,
  GoalId,
  LevelType,
  WeightLogDoc,
  WorkoutLogDoc,
} from '../types/fitness';
import { buildPersonalRecords, inferMuscleGroup } from '../utils/progressAnalytics';
import { applyProgressiveOverloadToAiPlan } from '../utils/progressiveOverload';

export type AiModalTab = 'plan' | 'form-coach';

interface UseAiRoutineGeneratorProps {
  isOpen: boolean;
  currentUser: User | null;
  defaultGoal: GoalId;
  defaultLevel: LevelType;
  initialTab?: AiModalTab;
  initialEquipmentName?: string;
  onSaveSuccess?: () => void;
}

function computeConsecutiveDayStreak(logs: WorkoutLogDoc[]): number {
  if (logs.length === 0) return 0;
  const uniqueDates = Array.from(
    new Set(
      logs
        .map((l) => l.performedDate)
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    )
  ).sort((a, b) => b.localeCompare(a));

  if (uniqueDates.length === 0) return 0;
  let streak = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = new Date(`${uniqueDates[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${uniqueDates[i]}T00:00:00Z`).getTime();
    const diffDays = Math.round((prev - curr) / (1000 * 60 * 60 * 24));
    if (diffDays <= 3) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function useAiRoutineGenerator({
  isOpen,
  currentUser,
  defaultGoal,
  defaultLevel,
  initialTab = 'plan',
  initialEquipmentName,
  onSaveSuccess,
}: UseAiRoutineGeneratorProps) {
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<AiModalTab>(initialTab);
  const [goal, setGoal] = useState<GoalId>(defaultGoal);
  const [level, setLevel] = useState<LevelType>(defaultLevel);
  const [durationMin, setDurationMin] = useState<number>(45);
  const [targetDays, setTargetDays] = useState<number>(3);
  const [ageInput, setAgeInput] = useState<string>('');
  const [focusArea, setFocusArea] = useState<string>('Tüm Vücut (Full Body)');
  const [injuryConstraint, setInjuryConstraint] = useState<string>('');
  const [extraNotes, setExtraNotes] = useState<string>('');
  const [useHistoryContext, setUseHistoryContext] = useState<boolean>(true);

  const [historyLogs, setHistoryLogs] = useState<WorkoutLogDoc[]>([]);
  const [historyWeights, setHistoryWeights] = useState<WeightLogDoc[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [generatedPlan, setGeneratedPlan] =
    useState<GeneratedWorkoutPlan | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copiedPlan, setCopiedPlan] = useState(false);

  // Form Coach state
  const [coachEquipment, setCoachEquipment] = useState<string>(
    initialEquipmentName || 'Biyomekanik Chest Press Makinesi'
  );
  const [coachQuestion, setCoachQuestion] = useState<string>('');
  const [coachLevel, setCoachLevel] = useState<LevelType>(defaultLevel);
  const [coachInjuryNote, setCoachInjuryNote] = useState<string>('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState('');
  const [coachAnswer, setCoachAnswer] = useState<AiFormCoachResponse | null>(
    null
  );

  const [quota, setQuota] = useState<DailyQuota>({
    dailyLimit: 20,
    usedToday: 0,
    remaining: 20,
    isLimitReached: false,
  });
  const [isQuotaLoading, setIsQuotaLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialEquipmentName && initialEquipmentName.trim()) {
      setCoachEquipment(initialEquipmentName.trim());
    }
  }, [isOpen, initialTab, initialEquipmentName]);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    let isMounted = true;
    setIsQuotaLoading(true);

    fetchAiUsageStatus(currentUser)
      .then((data) => {
        if (isMounted && data) {
          setQuota(data);
        }
      })
      .catch((err) => {
        console.warn('Kota bilgisi alınırken hata oluştu:', err);
      })
      .finally(() => {
        if (isMounted) setIsQuotaLoading(false);
      });

    // Kullanıcının geçmiş antrenman & kilo kayıtlarını önbellekten veya Firestore'dan yükle
    const cachedWorkoutLogs = qc.getQueryData<WorkoutLogDoc[]>([
      'workoutLogs',
      currentUser.uid,
    ]);
    const cachedWeightLogs = qc.getQueryData<WeightLogDoc[]>([
      'weightLogs',
      currentUser.uid,
    ]);

    if (cachedWorkoutLogs && cachedWorkoutLogs.length > 0) {
      setHistoryLogs(cachedWorkoutLogs);
    } else {
      getDocs(
        query(
          collection(db, `users/${currentUser.uid}/workoutLogs`),
          where('userId', '==', currentUser.uid)
        )
      )
        .then((snap) => {
          if (!isMounted) return;
          const list: WorkoutLogDoc[] = [];
          snap.forEach((docSnap) => {
            list.push({
              id: docSnap.id,
              ...(docSnap.data() as Omit<WorkoutLogDoc, 'id'>),
            });
          });
          list.sort((a, b) => b.performedDate.localeCompare(a.performedDate));
          setHistoryLogs(list);
        })
        .catch(() => {});
    }

    if (cachedWeightLogs && cachedWeightLogs.length > 0) {
      setHistoryWeights(cachedWeightLogs);
    } else {
      getDocs(
        query(
          collection(db, `users/${currentUser.uid}/weightLogs`),
          where('userId', '==', currentUser.uid)
        )
      )
        .then((snap) => {
          if (!isMounted) return;
          const list: WeightLogDoc[] = [];
          snap.forEach((docSnap) => {
            list.push({
              id: docSnap.id,
              ...(docSnap.data() as Omit<WeightLogDoc, 'id'>),
            });
          });
          list.sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));
          setHistoryWeights(list);
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
    };
  }, [isOpen, currentUser, qc]);

  const historyContext = useMemo<AiHistoryContext | undefined>(() => {
    if (historyLogs.length === 0 && historyWeights.length === 0) {
      return undefined;
    }

    const sortedLogs = [...historyLogs].sort((a, b) =>
      b.performedDate.localeCompare(a.performedDate)
    );
    const { records } = buildPersonalRecords(sortedLogs);

    const sortedWeights = [...historyWeights].sort((a, b) =>
      b.recordedDate.localeCompare(a.recordedDate)
    );
    const latestWeightKg =
      sortedWeights.length > 0 && sortedWeights[0].weightKg >= 20
        ? Number(sortedWeights[0].weightKg)
        : undefined;

    return {
      totalSessions: sortedLogs.length,
      currentStreakDays: computeConsecutiveDayStreak(sortedLogs),
      latestWeightKg,
      recentWorkouts: sortedLogs.slice(0, 6).map((log) => ({
        title: (log.routineTitle || 'Antrenman').slice(0, 100),
        category: log.category,
        muscleGroup: inferMuscleGroup(log),
        completedSets: Math.max(1, Math.min(100, Number(log.completedSets) || 1)),
        weightKg: Math.max(0, Math.min(1000, Number(log.weightKg) || 0)),
        durationMin: Math.max(1, Math.min(600, Number(log.durationMin) || 30)),
        performedDate: /^\d{4}-\d{2}-\d{2}$/.test(log.performedDate)
          ? log.performedDate
          : new Date().toISOString().slice(0, 10),
      })),
      topRecords: records.slice(0, 5).map((r) => ({
        title: r.title.slice(0, 100),
        maxWeightKg: r.maxWeightKg,
        maxVolumeKg: r.maxVolumeKg,
      })),
    };
  }, [historyLogs, historyWeights]);

  const historyStats = useMemo(() => {
    const topRec = historyContext?.topRecords[0];
    return {
      totalSessions: historyContext?.totalSessions ?? 0,
      topRecordLabel:
        topRec && topRec.maxWeightKg > 0
          ? `${topRec.title} (${topRec.maxWeightKg} kg)`
          : undefined,
      latestWeightKg: historyContext?.latestWeightKg,
    };
  }, [historyContext]);

  const isLimitReached =
    quota.remaining <= 0 || quota.usedToday >= quota.dailyLimit;

  const updateQuotaFromResponse = (usage?: DailyQuota) => {
    if (usage) {
      setQuota(usage);
    } else {
      setQuota((prev) => {
        const nextUsed = prev.usedToday + 1;
        const nextRemaining = Math.max(0, prev.dailyLimit - nextUsed);
        return {
          ...prev,
          usedToday: nextUsed,
          remaining: nextRemaining,
          isLimitReached: nextRemaining <= 0,
        };
      });
    }
  };

  const handleGenerate = async () => {
    if (!currentUser) {
      setErrorMsg(
        'Yapay zekâ özelliğini kullanmak için lütfen önce üye girişi yapın.'
      );
      return;
    }

    if (isLimitReached) {
      setErrorMsg(
        'Günlük 20 olan yapay zekâ istek hakkınız dolmuştur. Yeni haklarınız yarın (00:00) sıfırlanacaktır.'
      );
      return;
    }

    let parsedAge: number | undefined;
    const trimmedAge = ageInput.trim();
    if (trimmedAge !== '') {
      const numericAge = Number(trimmedAge);
      if (!Number.isInteger(numericAge) || numericAge < 13 || numericAge > 95) {
        setErrorMsg('Yaş alanı 13 ile 95 arasında tam sayı olmalıdır.');
        return;
      }
      parsedAge = numericAge;
    }

    setIsLoading(true);
    setErrorMsg('');
    setSavedSuccess(false);

    try {
      const result = await generateAiRoutinePlan(currentUser, {
        goal,
        level,
        durationMin,
        targetDays,
        age: parsedAge,
        focusArea,
        injuryConstraint,
        extraNotes,
        historyContext:
          useHistoryContext && historyContext && historyContext.totalSessions > 0
            ? historyContext
            : undefined,
      });

      setGeneratedPlan(result.plan);
      updateQuotaFromResponse(result.usage);
    } catch (err: unknown) {
      console.error('Yapay zekâ plan üretim hatası:', err);
      if (err instanceof AiLimitReachedError && err.isDailyLimit) {
        setQuota((prev) => ({
          ...prev,
          usedToday: prev.dailyLimit,
          remaining: 0,
          isLimitReached: true,
        }));
      } else {
        fetchAiUsageStatus(currentUser)
          .then((freshQuota) => {
            if (freshQuota) setQuota(freshQuota);
          })
          .catch(() => {});
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Plan oluşturulurken bir hata oluştu.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const updateGeneratedPlan = (updated: GeneratedWorkoutPlan) => {
    setGeneratedPlan(updated);
    setSavedSuccess(false);
  };

  const applyOverloadToGeneratedPlan = () => {
    if (!generatedPlan) return;
    setGeneratedPlan(applyProgressiveOverloadToAiPlan(generatedPlan));
    setSavedSuccess(false);
  };

  const handleSaveToDrafts = async () => {
    if (!currentUser || !generatedPlan) return;
    setIsSaving(true);
    setErrorMsg('');
    try {
      await saveAiPlanAsDraft(currentUser, generatedPlan);
      setSavedSuccess(true);
      if (onSaveSuccess) onSaveSuccess();
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyPlan = () => {
    if (!generatedPlan) return;
    navigator.clipboard.writeText(formatAiPlanForClipboard(generatedPlan));
    setCopiedPlan(true);
    setTimeout(() => setCopiedPlan(false), 2500);
  };

  const handleAskFormCoach = async () => {
    if (!currentUser) {
      setCoachError(
        'AI Form Koçunu kullanmak için lütfen önce üye girişi yapın.'
      );
      return;
    }
    if (isLimitReached) {
      setCoachError(
        'Günlük 20 olan yapay zekâ istek hakkınız dolmuştur. Yeni haklarınız yarın (00:00) sıfırlanacaktır.'
      );
      return;
    }

    const eq = coachEquipment.trim();
    const q = coachQuestion.trim();
    if (eq.length < 2) {
      setCoachError('Lütfen ekipman veya hareket adını belirtin.');
      return;
    }
    if (q.length < 5) {
      setCoachError('Lütfen form hakkında en az 5 karakterlik bir soru yazın.');
      return;
    }

    setCoachLoading(true);
    setCoachError('');

    try {
      const result = await askAiFormCoach(currentUser, {
        equipmentOrExercise: eq,
        question: q,
        level: coachLevel,
        injuryNote: coachInjuryNote.trim(),
      });
      setCoachAnswer(result.answer);
      updateQuotaFromResponse(result.usage);
    } catch (err: unknown) {
      console.error('AI Form Koçu hatası:', err);
      if (err instanceof AiLimitReachedError && err.isDailyLimit) {
        setQuota((prev) => ({
          ...prev,
          usedToday: prev.dailyLimit,
          remaining: 0,
          isLimitReached: true,
        }));
      }
      setCoachError(
        err instanceof Error
          ? err.message
          : 'AI Form Koçu yanıtı alınırken hata oluştu.'
      );
    } finally {
      setCoachLoading(false);
    }
  };

  return {
    activeTab,
    setActiveTab,
    goal,
    setGoal,
    level,
    setLevel,
    durationMin,
    setDurationMin,
    targetDays,
    setTargetDays,
    ageInput,
    setAgeInput,
    focusArea,
    setFocusArea,
    injuryConstraint,
    setInjuryConstraint,
    extraNotes,
    setExtraNotes,
    useHistoryContext,
    setUseHistoryContext,
    historyStats,
    isLoading,
    errorMsg,
    generatedPlan,
    updateGeneratedPlan,
    applyOverloadToGeneratedPlan,
    isSaving,
    savedSuccess,
    copiedPlan,
    quota,
    isQuotaLoading,
    isLimitReached,
    handleGenerate,
    handleSaveToDrafts,
    handleCopyPlan,
    coachEquipment,
    setCoachEquipment,
    coachQuestion,
    setCoachQuestion,
    coachLevel,
    setCoachLevel,
    coachInjuryNote,
    setCoachInjuryNote,
    coachLoading,
    coachError,
    coachAnswer,
    handleAskFormCoach,
  };
}
