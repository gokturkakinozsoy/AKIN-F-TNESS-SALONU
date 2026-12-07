import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  GoalId,
  MealLogDoc,
  MealType,
  NutritionTargetDoc,
  WaterLogDoc,
} from '../types/fitness';
import { getTurkeyDateStr } from '../utils/membershipHelpers';
import {
  buildWeeklyNutritionSummary,
  computeRecommendedTargets,
  type MacroTargetsValues,
  sumDailyMeals,
} from '../utils/nutritionHelpers';
import { isLikelyOfflineError } from '../utils/offlineMutationQueue';
import {
  useFirestoreCollectionQuery,
  useFirestoreDocumentQuery,
} from './useFirestoreSubscriptionQuery';

export interface SaveNutritionTargetsInput {
  goal: GoalId;
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  waterTargetMl: number;
}

export interface AddMealLogInput {
  mealType: MealType;
  foodName: string;
  portionLabel?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  loggedDate: string;
  notes?: string;
}

interface NutritionOfflineCache {
  meals: MealLogDoc[];
  waters: WaterLogDoc[];
}

function getNutritionCacheKey(uid: string): string {
  return `akin_nutrition_offline_v1_${uid}`;
}

function readNutritionOfflineCache(uid: string): NutritionOfflineCache {
  if (typeof window === 'undefined' || !uid || uid === 'anon') {
    return { meals: [], waters: [] };
  }
  try {
    const raw = window.localStorage.getItem(getNutritionCacheKey(uid));
    if (!raw) return { meals: [], waters: [] };
    const parsed = JSON.parse(raw) as Partial<NutritionOfflineCache>;
    return {
      meals: Array.isArray(parsed.meals) ? parsed.meals : [],
      waters: Array.isArray(parsed.waters) ? parsed.waters : [],
    };
  } catch {
    return { meals: [], waters: [] };
  }
}

function writeNutritionOfflineCache(
  uid: string,
  cache: NutritionOfflineCache
): void {
  if (typeof window === 'undefined' || !uid || uid === 'anon') return;
  try {
    window.localStorage.setItem(
      getNutritionCacheKey(uid),
      JSON.stringify({
        meals: cache.meals.slice(0, 120),
        waters: cache.waters.slice(0, 60),
      })
    );
  } catch {
    // localStorage dolu ise sessizce devam et
  }
}

export function useNutritionData(
  user: User | null,
  profileGoal: GoalId = 'baslangic',
  profileWeightKg: number = 74,
  profileHeightCm: number = 175,
  profileWeeklyDays: number = 3,
  selectedDate: string = getTurkeyDateStr()
) {
  const uid = user?.uid ?? 'anon';
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [offlineFallbackReady, setOfflineFallbackReady] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const initialCache = useMemo(() => readNutritionOfflineCache(uid), [uid]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!navigator.onLine) {
      setOfflineFallbackReady(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setOfflineFallbackReady(true);
    }, 900);
    const onOffline = () => setOfflineFallbackReady(true);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
    };
  }, [uid]);

  const {
    data: savedTarget,
    isLoading: loadingTargets,
    error: targetError,
  } = useFirestoreDocumentQuery<NutritionTargetDoc | null>({
    queryKey: ['nutritionTarget', uid],
    firestorePath: `users/${uid}/nutritionTargets/current`,
    enabled: Boolean(user),
    silentError: true,
    initialData: null,
    buildRef: () => doc(db, 'users', uid, 'nutritionTargets', 'current'),
    mapSnapshot: (snap) =>
      snap.exists()
        ? {
            id: snap.id,
            ...(snap.data() as Omit<NutritionTargetDoc, 'id'>),
          }
        : null,
  });

  const {
    data: mealLogs,
    isLoading: loadingMeals,
    error: mealsError,
  } = useFirestoreCollectionQuery<MealLogDoc>({
    queryKey: ['mealLogs', uid],
    firestorePath: `users/${uid}/mealLogs`,
    enabled: Boolean(user),
    silentError: true,
    initialData: initialCache.meals,
    buildQuery: () =>
      query(
        collection(db, `users/${uid}/mealLogs`),
        where('userId', '==', uid),
        limit(180)
      ),
    mapSnapshot: (snap) => {
      const list: MealLogDoc[] = [];
      snap.forEach((d) => {
        list.push({
          id: d.id,
          ...(d.data() as Omit<MealLogDoc, 'id'>),
        });
      });
      list.sort((a, b) => {
        if (a.loggedDate !== b.loggedDate) {
          return b.loggedDate.localeCompare(a.loggedDate);
        }
        return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
      });
      return list;
    },
  });

  const {
    data: waterLogs,
    isLoading: loadingWater,
    error: waterError,
  } = useFirestoreCollectionQuery<WaterLogDoc>({
    queryKey: ['waterLogs', uid],
    firestorePath: `users/${uid}/waterLogs`,
    enabled: Boolean(user),
    silentError: true,
    initialData: initialCache.waters,
    buildQuery: () =>
      query(
        collection(db, `users/${uid}/waterLogs`),
        where('userId', '==', uid),
        limit(60)
      ),
    mapSnapshot: (snap) => {
      const list: WaterLogDoc[] = [];
      snap.forEach((d) => {
        list.push({
          id: d.id,
          ...(d.data() as Omit<WaterLogDoc, 'id'>),
        });
      });
      list.sort((a, b) => b.date.localeCompare(a.date));
      return list;
    },
  });

  useEffect(() => {
    if (!user) return;
    writeNutritionOfflineCache(uid, {
      meals: mealLogs,
      waters: waterLogs,
    });
  }, [mealLogs, waterLogs, uid, user]);

  const nonOfflineTargetErr =
    targetError && !isLikelyOfflineError(targetError) ? targetError : null;
  const nonOfflineMealsErr =
    mealsError && !isLikelyOfflineError(mealsError) ? mealsError : null;
  const nonOfflineWaterErr =
    waterError && !isLikelyOfflineError(waterError) ? waterError : null;

  const combinedError =
    error ||
    (nonOfflineTargetErr
      ? 'Beslenme hedefleri okunamadı.'
      : nonOfflineMealsErr
        ? 'Öğün kayıtları yüklenemedi.'
        : nonOfflineWaterErr
          ? 'Su tüketimi verileri yüklenemedi.'
          : '');

  const defaultRecommended = useMemo(
    () =>
      computeRecommendedTargets(
        profileGoal,
        profileWeightKg,
        profileHeightCm,
        profileWeeklyDays
      ),
    [profileGoal, profileWeightKg, profileHeightCm, profileWeeklyDays]
  );

  const effectiveTargets: MacroTargetsValues = useMemo(() => {
    if (!savedTarget) return defaultRecommended;
    return {
      goal: savedTarget.goal,
      dailyCalorieTarget: savedTarget.dailyCalorieTarget,
      proteinTargetG: savedTarget.proteinTargetG,
      carbsTargetG: savedTarget.carbsTargetG,
      fatTargetG: savedTarget.fatTargetG,
      waterTargetMl: savedTarget.waterTargetMl,
    };
  }, [savedTarget, defaultRecommended]);

  const dailyMeals = useMemo(
    () => mealLogs.filter((m) => m.loggedDate === selectedDate),
    [mealLogs, selectedDate]
  );

  const dailyTotals = useMemo(() => sumDailyMeals(dailyMeals), [dailyMeals]);

  const dailyWaterMl = useMemo(() => {
    const found = waterLogs.find((w) => w.date === selectedDate);
    return found ? Number(found.amountMl) || 0 : 0;
  }, [waterLogs, selectedDate]);

  const weeklySummary = useMemo(
    () =>
      buildWeeklyNutritionSummary(
        mealLogs,
        waterLogs,
        effectiveTargets.dailyCalorieTarget,
        selectedDate
      ),
    [mealLogs, waterLogs, effectiveTargets.dailyCalorieTarget, selectedDate]
  );

  const targetsMutation = useMutation({
    mutationFn: async (vars: {
      uid: string;
      payload: Record<string, unknown>;
      merge: boolean;
    }) => {
      await setDoc(
        doc(db, 'users', vars.uid, 'nutritionTargets', 'current'),
        vars.payload,
        { merge: vars.merge }
      );
    },
  });

  const addMealMutation = useMutation({
    mutationFn: async (vars: {
      mealsPath: string;
      docId: string;
      payload: Record<string, unknown>;
    }) => {
      await setDoc(doc(db, vars.mealsPath, vars.docId), vars.payload);
    },
  });

  const deleteMealMutation = useMutation({
    mutationFn: async (vars: { uid: string; mealId: string }) => {
      await deleteDoc(doc(db, 'users', vars.uid, 'mealLogs', vars.mealId));
    },
  });

  const waterMutation = useMutation({
    mutationFn: async (vars: {
      uid: string;
      safeDate: string;
      clampedMl: number;
      merge: boolean;
    }) => {
      await setDoc(
        doc(db, 'users', vars.uid, 'waterLogs', vars.safeDate),
        {
          userId: vars.uid,
          date: vars.safeDate,
          amountMl: vars.clampedMl,
          updatedAt: serverTimestamp(),
        },
        { merge: vars.merge }
      );
    },
  });

  const saveTargets = async (input: SaveNutritionTargetsInput) => {
    if (!user) return false;
    setError('');
    const targetPath = `users/${user.uid}/nutritionTargets/current`;

    const payload = {
      userId: user.uid,
      goal: input.goal,
      dailyCalorieTarget: Math.min(
        8000,
        Math.max(800, Math.round(Number(input.dailyCalorieTarget) || 2000))
      ),
      proteinTargetG: Math.min(
        500,
        Math.max(20, Math.round(Number(input.proteinTargetG) || 120))
      ),
      carbsTargetG: Math.min(
        1000,
        Math.max(20, Math.round(Number(input.carbsTargetG) || 200))
      ),
      fatTargetG: Math.min(
        400,
        Math.max(10, Math.round(Number(input.fatTargetG) || 65))
      ),
      waterTargetMl: Math.min(
        8000,
        Math.max(500, Math.round(Number(input.waterTargetMl) || 2500))
      ),
      updatedAt: serverTimestamp(),
    };

    try {
      const writePromise = targetsMutation.mutateAsync({
        uid: user.uid,
        payload,
        merge: savedTarget !== null,
      });
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        void writePromise.catch(() => {});
        return true;
      }
      await writePromise;
      return true;
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        return true;
      }
      setError('Günlük hedefler kaydedilirken bir hata oluştu.');
      handleFirestoreError(
        err,
        savedTarget ? OperationType.UPDATE : OperationType.CREATE,
        targetPath
      );
      return false;
    }
  };

  const addMeal = async (input: AddMealLogInput) => {
    if (!user) return false;
    const foodName = input.foodName.trim().slice(0, 120);
    if (!foodName) {
      setError('Lütfen bir yiyecek veya öğün adı girin.');
      return false;
    }

    setError('');
    const mealsPath = `users/${user.uid}/mealLogs`;
    const newDocRef = doc(collection(db, mealsPath));
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(input.loggedDate)
      ? input.loggedDate
      : getTurkeyDateStr();

    const safeCalories = Math.min(
      5000,
      Math.max(1, Math.round(Number(input.calories) || 1))
    );
    const safeProtein = Math.min(
      500,
      Math.max(0, Math.round(Number(input.proteinG) || 0))
    );
    const safeCarbs = Math.min(
      800,
      Math.max(0, Math.round(Number(input.carbsG) || 0))
    );
    const safeFat = Math.min(
      400,
      Math.max(0, Math.round(Number(input.fatG) || 0))
    );

    const payload: Record<string, unknown> = {
      userId: user.uid,
      mealType: input.mealType,
      foodName,
      calories: safeCalories,
      proteinG: safeProtein,
      carbsG: safeCarbs,
      fatG: safeFat,
      loggedDate: safeDate,
      createdAt: serverTimestamp(),
    };

    const portion = (input.portionLabel || '').trim().slice(0, 80);
    if (portion) {
      payload.portionLabel = portion;
    }
    const notes = (input.notes || '').trim().slice(0, 240);
    if (notes) {
      payload.notes = notes;
    }

    const optimisticMeal: MealLogDoc = {
      id: newDocRef.id,
      userId: user.uid,
      mealType: input.mealType,
      foodName,
      calories: safeCalories,
      proteinG: safeProtein,
      carbsG: safeCarbs,
      fatG: safeFat,
      loggedDate: safeDate,
      ...(portion ? { portionLabel: portion } : {}),
      ...(notes ? { notes } : {}),
    };

    qc.setQueryData<MealLogDoc[]>(['mealLogs', uid], (prev = []) => [
      optimisticMeal,
      ...prev.filter((item) => item.id !== newDocRef.id),
    ]);

    try {
      const writePromise = addMealMutation.mutateAsync({
        mealsPath,
        docId: newDocRef.id,
        payload,
      });
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        void writePromise.catch(() => {});
        return true;
      }
      await writePromise;
      return true;
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        return true;
      }
      qc.setQueryData<MealLogDoc[]>(['mealLogs', uid], (prev = []) =>
        prev.filter((item) => item.id !== newDocRef.id)
      );
      setError('Öğün kaydedilirken bir hata oluştu.');
      handleFirestoreError(err, OperationType.CREATE, mealsPath);
      return false;
    }
  };

  const deleteMeal = async (mealId: string) => {
    if (!user) return;
    setError('');
    setBusyId(mealId);
    const docPath = `users/${user.uid}/mealLogs/${mealId}`;
    const prevMeals = qc.getQueryData<MealLogDoc[]>(['mealLogs', uid]) ?? [];
    qc.setQueryData<MealLogDoc[]>(['mealLogs', uid], (prev = []) =>
      prev.filter((item) => item.id !== mealId)
    );
    try {
      const writePromise = deleteMealMutation.mutateAsync({
        uid: user.uid,
        mealId,
      });
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        void writePromise.catch(() => {});
        return;
      }
      await writePromise;
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        return;
      }
      qc.setQueryData<MealLogDoc[]>(['mealLogs', uid], prevMeals);
      setError('Öğün kaydı silinemedi.');
      handleFirestoreError(err, OperationType.DELETE, docPath);
    } finally {
      setBusyId(null);
    }
  };

  const setWaterAmount = async (
    amountMl: number,
    dateStr: string = selectedDate
  ) => {
    if (!user) return false;
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : getTurkeyDateStr();
    const clampedMl = Math.min(15000, Math.max(0, Math.round(amountMl)));
    const existing = waterLogs.find((w) => w.date === safeDate);
    const docPath = `users/${user.uid}/waterLogs/${safeDate}`;

    setError('');
    setBusyId(`water_${safeDate}`);

    const prevWater = qc.getQueryData<WaterLogDoc[]>(['waterLogs', uid]) ?? [];
    const nextWaterDoc: WaterLogDoc = {
      id: safeDate,
      userId: user.uid,
      date: safeDate,
      amountMl: clampedMl,
    };
    qc.setQueryData<WaterLogDoc[]>(['waterLogs', uid], (prev = []) => {
      const filtered = prev.filter((item) => item.date !== safeDate);
      return [nextWaterDoc, ...filtered].sort((a, b) =>
        b.date.localeCompare(a.date)
      );
    });

    try {
      const writePromise = waterMutation.mutateAsync({
        uid: user.uid,
        safeDate,
        clampedMl,
        merge: Boolean(existing),
      });
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        void writePromise.catch(() => {});
        return true;
      }
      await writePromise;
      return true;
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        return true;
      }
      qc.setQueryData<WaterLogDoc[]>(['waterLogs', uid], prevWater);
      setError('Su tüketimi güncellenemedi.');
      handleFirestoreError(
        err,
        existing ? OperationType.UPDATE : OperationType.CREATE,
        docPath
      );
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const adjustWater = async (
    deltaMl: number,
    dateStr: string = selectedDate
  ) => {
    const current = waterLogs.find((w) => w.date === dateStr)?.amountMl ?? 0;
    return setWaterAmount(Math.max(0, current + deltaMl), dateStr);
  };

  const isLoading =
    !offlineFallbackReady && (loadingTargets || loadingMeals || loadingWater);

  return {
    loading: isLoading,
    hasCustomTarget: savedTarget !== null,
    effectiveTargets,
    defaultRecommended,
    mealLogs,
    dailyMeals,
    dailyTotals,
    dailyWaterMl,
    weeklySummary,
    saving: targetsMutation.isPending || addMealMutation.isPending,
    busyId,
    error: combinedError,
    setError,
    saveTargets,
    addMeal,
    deleteMeal,
    adjustWater,
    setWaterAmount,
  };
}
