import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scale,
  Smartphone,
  Timer,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  MuscleGroup,
  RoutineCategory,
  SharedRoutineDoc,
} from '../../types/fitness';
import type { NewWorkoutLogInput } from '../../hooks/useWorkoutLogs';
import { getTodayDateString } from '../../hooks/useWorkoutLogs';
import { MUSCLE_GROUPS } from '../../utils/progressAnalytics';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';
import {
  buildCompactSessionNotes,
  computeEntrySetCount,
  computeWorkoutSessionStats,
  type WorkoutSetEntry,
  type WorkoutSummaryCardData,
} from '../../utils/gymTools';
import BarbellPlateCalculator from './tools/BarbellPlateCalculator';
import OneRepMaxEstimator from './tools/OneRepMaxEstimator';
import SessionSetLoggerPanel from './tools/SessionSetLoggerPanel';
import WorkoutCompletionSummaryCard from './tools/WorkoutCompletionSummaryCard';

interface WorkoutFocusModeModalProps {
  isOpen: boolean;
  routine?: SharedRoutineDoc | null;
  saving?: boolean;
  weeklyStreak?: number;
  athleteName?: string;
  onClose: () => void;
  onFinishWorkout: (input: NewWorkoutLogInput) => Promise<boolean>;
}

type FocusToolTab = 'session' | 'plates' | 'oneRm';

const REST_PRESETS = [30, 60, 90, 120, 180] as const;

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Sessizce geç (tarayıcı ses izni yoksa)
  }
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function WorkoutFocusModeModal({
  isOpen,
  routine,
  saving = false,
  weeklyStreak = 0,
  athleteName,
  onClose,
  onFinishWorkout,
}: WorkoutFocusModeModalProps) {
  const { t } = useTranslation();
  const modalRef = useAccessibleModal({ isOpen, onClose });

  const [activeTab, setActiveTab] = useState<FocusToolTab>('session');
  const [completedSummary, setCompletedSummary] =
    useState<WorkoutSummaryCardData | null>(null);

  // Antrenman bilgileri
  const [title, setTitle] = useState(
    routine?.title || t('workouts.focus.defaultTitle')
  );
  const [category, setCategory] = useState<RoutineCategory>(
    routine?.category || 'Kuvvet'
  );
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('Göğüs');
  const [weightKg, setWeightKg] = useState<number>(60);
  const [plateCalcWeightKg, setPlateCalcWeightKg] = useState<number>(80);
  const [manualExtraSets, setManualExtraSets] = useState<number>(0);
  const [setEntries, setSetEntries] = useState<WorkoutSetEntry[]>([]);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Toplam oturum sayacı
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isSessionRunning, setIsSessionRunning] = useState(true);

  // Set arası dinlenme sayacı
  const [restPresetSec, setRestPresetSec] = useState<number>(90);
  const [restRemainingSec, setRestRemainingSec] = useState<number>(90);
  const [isRestRunning, setIsRestRunning] = useState(false);
  const [autoStartRest, setAutoStartRest] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [restFinishedPulse, setRestFinishedPulse] = useState(false);

  // Screen Wake Lock durumu
  const [keepAwakeWanted, setKeepAwakeWanted] = useState(true);
  const [wakeLockStatus, setWakeLockStatus] = useState<
    'active' | 'unsupported' | 'inactive'
  >('inactive');
  const wakeLockSentinelRef = useRef<{ release: () => Promise<void> } | null>(
    null
  );
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('session');
    setCompletedSummary(null);
    setTitle(routine?.title || t('workouts.focus.defaultTitle'));
    setCategory(routine?.category || 'Kuvvet');
    setManualExtraSets(0);
    setSetEntries([]);
    setCheckedSteps({});
    setElapsedSec(0);
    setIsSessionRunning(true);
    setRestRemainingSec(restPresetSec);
    setIsRestRunning(false);
    setRestFinishedPulse(false);
    setErrorMsg('');
    setNotes('');
  }, [isOpen, routine, restPresetSec, t]);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockSentinelRef.current) {
      try {
        await wakeLockSentinelRef.current.release();
      } catch {
        // Ignore release errors
      }
      wakeLockSentinelRef.current = null;
    }
    setWakeLockStatus((prev) => (prev === 'unsupported' ? prev : 'inactive'));
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (!isOpen || !keepAwakeWanted) return;
    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<{ release: () => Promise<void> }>;
      };
    };
    if (!nav.wakeLock) {
      setWakeLockStatus('unsupported');
      return;
    }
    try {
      const sentinel = await nav.wakeLock.request('screen');
      wakeLockSentinelRef.current = sentinel;
      setWakeLockStatus('active');
    } catch {
      setWakeLockStatus('inactive');
    }
  }, [isOpen, keepAwakeWanted]);

  useEffect(() => {
    if (!isOpen || completedSummary) {
      void releaseWakeLock();
      return;
    }
    if (keepAwakeWanted) {
      void acquireWakeLock();
    } else {
      void releaseWakeLock();
    }

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        isOpen &&
        keepAwakeWanted &&
        !completedSummary
      ) {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseWakeLock();
    };
  }, [isOpen, keepAwakeWanted, completedSummary, acquireWakeLock, releaseWakeLock]);

  // Oturum sayacı
  useEffect(() => {
    if (!isOpen || !isSessionRunning || completedSummary) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, isSessionRunning, completedSummary]);

  // Set arası dinlenme geri sayımı
  useEffect(() => {
    if (!isOpen || !isRestRunning || completedSummary) return;
    const id = window.setInterval(() => {
      setRestRemainingSec((prev) => {
        if (prev <= 1) {
          setIsRestRunning(false);
          setRestFinishedPulse(true);
          if (soundEnabled) {
            playGentleChime();
          }
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate([120, 60, 120]);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, isRestRunning, soundEnabled, completedSummary]);

  const loggedSetsFromEntries = useMemo(
    () => setEntries.reduce((acc, e) => acc + computeEntrySetCount(e), 0),
    [setEntries]
  );
  const completedSets = loggedSetsFromEntries + manualExtraSets;

  const sessionMetrics = useMemo(
    () =>
      computeWorkoutSessionStats(
        setEntries,
        completedSets,
        weightKg
      ),
    [setEntries, completedSets, weightKg]
  );

  if (!isOpen) return null;

  const startRestCountdown = (seconds = restPresetSec) => {
    setRestFinishedPulse(false);
    setRestRemainingSec(seconds);
    setIsRestRunning(true);
  };

  const handleLogSetDone = () => {
    setManualExtraSets((prev) => Math.min(100, prev + 1));
    if (autoStartRest) {
      startRestCountdown(restPresetSec);
    }
  };

  const handleAddDetailedEntry = (entry: WorkoutSetEntry) => {
    setSetEntries((prev) => [entry, ...prev]);
    if (entry.weightKg > 0) {
      setWeightKg(entry.weightKg);
    }
    if (autoStartRest) {
      startRestCountdown(restPresetSec);
    }
  };

  const handleRemoveDetailedEntry = (id: string) => {
    setSetEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const handleToggleStep = (index: number) => {
    setCheckedSteps((prev) => {
      const nextVal = !prev[index];
      if (nextVal && autoStartRest) {
        startRestCountdown(restPresetSec);
      }
      return { ...prev, [index]: nextVal };
    });
  };

  const handleFinish = async () => {
    setErrorMsg('');
    const finalSets = Math.max(1, sessionMetrics.totalCompletedSets);
    const finalWeight =
      setEntries.length > 0
        ? sessionMetrics.heaviestWeightKg
        : Math.max(0, Number(weightKg) || 0);
    const durationMin = Math.max(1, Math.round(elapsedSec / 60) || 1);
    const performedDate = getTodayDateString();
    const sessionTitle =
      title.trim() || t('workouts.focus.defaultSessionTitle');

    const finalNotes = buildCompactSessionNotes(notes, sessionMetrics, {
      supersetTag: t('workouts.tools.setLogger.modeSuperset'),
      dropsetTag: t('workouts.tools.setLogger.modeDropset'),
      est1RmTag: t('workouts.tools.completionCard.oneRmShort'),
      volumeTag: t('workouts.tools.completionCard.volumeShort'),
    });

    const ok = await onFinishWorkout({
      routineId: routine?.id,
      routineTitle: sessionTitle,
      category,
      muscleGroup,
      completedSets: finalSets,
      weightKg: finalWeight,
      durationMin,
      performedDate,
      notes: finalNotes,
    });

    if (ok) {
      await releaseWakeLock();
      setIsSessionRunning(false);
      setIsRestRunning(false);

      const highlightLines = setEntries
        .slice()
        .reverse()
        .map((entry) => {
          if (entry.kind === 'superset') {
            return `${t('workouts.tools.setLogger.modeSuperset')}: ${entry.exerciseName} (${entry.weightKg}kg×${entry.reps}) + ${entry.pairedExercise} (${entry.pairedWeightKg}kg×${entry.pairedReps})`;
          }
          if (entry.kind === 'dropset' && entry.dropStages) {
            return `${t('workouts.tools.setLogger.modeDropset')}: ${entry.exerciseName} (${entry.dropStages
              .map((s) => `${s.weightKg}kg×${s.reps}`)
              .join(' → ')})`;
          }
          return `${entry.exerciseName}: ${entry.weightKg} kg × ${entry.reps}`;
        });

      const nextStreak = Math.max(1, weeklyStreak);
      setCompletedSummary({
        title: sessionTitle,
        category,
        categoryLabel: t(`common.categories.${category}`, {
          defaultValue: category,
        }),
        muscleGroup,
        muscleLabel: t(`common.muscles.${muscleGroup}`, {
          defaultValue: muscleGroup,
        }),
        performedDate,
        durationMin,
        completedSets: finalSets,
        totalVolumeKg: sessionMetrics.totalVolumeKg,
        heaviestWeightKg: finalWeight,
        bestEstimated1RM: sessionMetrics.bestEstimated1RM,
        supersetCount: sessionMetrics.supersetCount,
        dropsetCount: sessionMetrics.dropsetCount,
        weeklyStreak: nextStreak,
        athleteName,
        highlightLines,
        notes: finalNotes,
      });
    } else {
      setErrorMsg(t('workouts.focus.saveError'));
    }
  };

  const restProgressPct =
    restPresetSec > 0
      ? Math.max(0, Math.min(100, Math.round((restRemainingSec / restPresetSec) * 100)))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-mode-title"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-3xl bg-[#16191c] border border-[#00ff66]/30 rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Üst Çubuk: Canlı Süre + Wake Lock + Kapat */}
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#121416] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-[#00ff66] block mb-0.5">
              {completedSummary
                ? t('workouts.tools.completionCard.badge')
                : t('workouts.focus.badge')}
            </span>
            <h2
              id="focus-mode-title"
              className="text-lg font-bold text-[#e2e8f0] truncate"
            >
              {title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!completedSummary && (
              <>
                <button
                  type="button"
                  onClick={() => setKeepAwakeWanted((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    keepAwakeWanted && wakeLockStatus === 'active'
                      ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                      : 'bg-[#1a1d20] border-white/[0.1] text-[#94a3b8] hover:text-[#e2e8f0]'
                  }`}
                  title={t('workouts.focus.wakeTooltip')}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>
                    {wakeLockStatus === 'unsupported'
                      ? t('workouts.focus.wakeUnsupported')
                      : keepAwakeWanted && wakeLockStatus === 'active'
                      ? t('workouts.focus.wakeOn')
                      : t('workouts.focus.wakeOff')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label={
                    soundEnabled
                      ? t('workouts.focus.muteAria')
                      : t('workouts.focus.unmuteAria')
                  }
                  className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#00ff66]" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t('workouts.focus.closeAria')}
              className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Salon İçi Araç Sekmeleri & Canlı Telemetri */}
        {!completedSummary && (
          <div className="px-5 py-2.5 border-b border-white/[0.08] bg-[#14171a] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div
              role="tablist"
              aria-label={t('workouts.tools.tabsAria')}
              className="inline-flex flex-wrap rounded-lg bg-[#121416] border border-white/[0.08] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'session'}
                onClick={() => setActiveTab('session')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'session'
                    ? 'bg-[#00ff66] text-[#121416]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5" />
                <span>{t('workouts.tools.tabSession')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'plates'}
                onClick={() => setActiveTab('plates')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'plates'
                    ? 'bg-[#00ff66] text-[#121416]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>{t('workouts.tools.tabPlates')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'oneRm'}
                onClick={() => setActiveTab('oneRm')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'oneRm'
                    ? 'bg-[#38bdf8] text-[#121416]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>{t('workouts.tools.tabOneRm')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94a3b8] tabular-nums">
              <span className="text-[#e2e8f0] font-semibold">
                {formatClock(elapsedSec)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t('workouts.tools.liveVolumeShort', {
                  volume: sessionMetrics.totalVolumeKg.toLocaleString('tr-TR'),
                })}
              </span>
              {sessionMetrics.bestEstimated1RM > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#00ff66] font-semibold">
                    ~1RM {sessionMetrics.bestEstimated1RM} kg
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* İçerik */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {completedSummary ? (
            <WorkoutCompletionSummaryCard
              data={completedSummary}
              isJustFinished
              onClose={onClose}
            />
          ) : activeTab === 'plates' ? (
            <BarbellPlateCalculator
              targetWeightKg={plateCalcWeightKg}
              onTargetWeightChange={setPlateCalcWeightKg}
              onApplyToWorkingWeight={(loadedKg) => {
                setWeightKg(loadedKg);
                setActiveTab('session');
              }}
            />
          ) : activeTab === 'oneRm' ? (
            <OneRepMaxEstimator
              initialWeightKg={weightKg}
              onSendWeightToPlateCalc={(kg) => {
                setPlateCalcWeightKg(kg);
                setActiveTab('plates');
              }}
              onApplyWeightToSet={(kg) => {
                setWeightKg(kg);
                setPlateCalcWeightKg(kg);
                setActiveTab('session');
              }}
            />
          ) : (
            <>
              {/* Süre & Dinlenme Sayaçları */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Toplam Seans Süresi */}
                <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#94a3b8] inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
                      <span>{t('workouts.focus.elapsedTime')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsSessionRunning((r) => !r)}
                      className="text-xs font-semibold text-[#00ff66] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {isSessionRunning ? (
                        <>
                          <Pause className="w-3 h-3" />
                          <span>{t('workouts.focus.pause')}</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          <span>{t('workouts.focus.resume')}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="font-display text-4xl font-bold text-[#e2e8f0] tabular-nums tracking-wider">
                    {formatClock(elapsedSec)}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                    <span className="text-xs text-[#94a3b8] tabular-nums">
                      {t('workouts.focus.completedSetsLabel')}{' '}
                      <strong className="text-[#00ff66] text-sm">
                        {completedSets}
                      </strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setManualExtraSets((s) => Math.max(0, s - 1))
                        }
                        aria-label={t('workouts.focus.decreaseSetAria')}
                        className="p-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] hover:border-white/25 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleLogSetDone}
                        className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('workouts.focus.completeSetBtn')}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Set Arası Dinlenme Sayacı */}
                <div
                  className={`rounded-xl p-4 border flex flex-col justify-between gap-3 transition-colors ${
                    restFinishedPulse
                      ? 'bg-[#00ff66]/10 border-[#00ff66]'
                      : 'bg-[#121416] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#94a3b8] inline-flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-[#38bdf8]" />
                      <span>{t('workouts.focus.restTimerTitle')}</span>
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#94a3b8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoStartRest}
                        onChange={(e) => setAutoStartRest(e.target.checked)}
                        className="accent-[#00ff66]"
                      />
                      <span>{t('workouts.focus.autoStartRest')}</span>
                    </label>
                  </div>

                  <div className="flex items-baseline justify-between gap-3">
                    <span
                      className={`font-display text-4xl font-bold tabular-nums tracking-wider ${
                        restRemainingSec === 0
                          ? 'text-[#00ff66]'
                          : 'text-[#38bdf8]'
                      }`}
                    >
                      {restRemainingSec === 0
                        ? t('workouts.focus.ready')
                        : formatClock(restRemainingSec)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setRestRemainingSec((s) => Math.max(0, s - 15))
                        }
                        className="px-2 py-1 rounded bg-[#1a1d20] border border-white/[0.08] text-[11px] font-semibold text-[#cbd5e1] hover:border-white/25 cursor-pointer tabular-nums"
                      >
                        -15s
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestRemainingSec((s) => s + 15)}
                        className="px-2 py-1 rounded bg-[#1a1d20] border border-white/[0.08] text-[11px] font-semibold text-[#cbd5e1] hover:border-white/25 cursor-pointer tabular-nums"
                      >
                        +15s
                      </button>
                    </div>
                  </div>

                  <div className="h-1.5 rounded-full bg-[#1a1d20] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300 bg-[#38bdf8]"
                      style={{ width: `${restProgressPct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {REST_PRESETS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            setRestPresetSec(sec);
                            startRestCountdown(sec);
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                            restPresetSec === sec
                              ? 'bg-[#38bdf8] text-[#121416]'
                              : 'bg-[#1a1d20] text-[#94a3b8] hover:text-[#e2e8f0]'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (restRemainingSec === 0) {
                            startRestCountdown(restPresetSec);
                          } else {
                            setIsRestRunning((r) => !r);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#38bdf8] cursor-pointer inline-flex items-center gap-1"
                      >
                        {isRestRunning ? (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>{t('workouts.focus.stop')}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>{t('workouts.focus.start')}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsRestRunning(false);
                          setRestFinishedPulse(false);
                          setRestRemainingSec(restPresetSec);
                        }}
                        aria-label={t('workouts.focus.resetRestAria')}
                        className="p-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Set / Superset / Dropset Kaydedici */}
              <SessionSetLoggerPanel
                routineSteps={routine?.steps}
                defaultExerciseName={title}
                workingWeightKg={weightKg}
                onWorkingWeightChange={(nextW) => {
                  setWeightKg(nextW);
                  setPlateCalcWeightKg(nextW);
                }}
                entries={setEntries}
                elapsedSec={elapsedSec}
                onAddEntry={handleAddDetailedEntry}
                onRemoveEntry={handleRemoveDetailedEntry}
                onOpenPlateCalculatorWithWeight={(kg) => {
                  setPlateCalcWeightKg(kg);
                  setActiveTab('plates');
                }}
              />

              {/* Program Adımları Kontrol Listesi */}
              {routine && routine.steps && routine.steps.length > 0 && (
                <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-[#00ff66]" />
                      <span>
                        {t('workouts.focus.stepsHeader', {
                          count: routine.steps.length,
                        })}
                      </span>
                    </span>
                    <span className="text-[11px] text-[#94a3b8] tabular-nums">
                      {t('workouts.focus.stepsDoneCount', {
                        done: Object.values(checkedSteps).filter(Boolean).length,
                        total: routine.steps.length,
                      })}
                    </span>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {routine.steps.map((step, idx) => {
                      const done = Boolean(checkedSteps[idx]);
                      return (
                        <label
                          key={`${idx}-${step.slice(0, 16)}`}
                          className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                            done
                              ? 'bg-[#00ff66]/10 border-[#00ff66]/40 text-[#e2e8f0]'
                              : 'bg-[#1a1d20] border-white/[0.06] text-[#cbd5e1] hover:border-white/20'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() => handleToggleStep(idx)}
                            className="mt-0.5 accent-[#00ff66]"
                          />
                          <span className={done ? 'line-through opacity-80' : ''}>
                            {step}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Kayıt Bilgileri */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-3">
                <div className="text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-[#00ff66]" />
                  <span>{t('workouts.focus.logDetailsTitle')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] text-[#94a3b8] mb-1">
                      {t('workouts.focus.titleLabel')}
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-[#94a3b8] mb-1">
                      {t('workouts.focus.muscleLabel')}
                    </label>
                    <select
                      value={muscleGroup}
                      onChange={(e) =>
                        setMuscleGroup(e.target.value as MuscleGroup)
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
                    >
                      {MUSCLE_GROUPS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {t(`common.muscles.${m.id}`, { defaultValue: m.label })}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] text-[#94a3b8] mb-1">
                      {t('workouts.focus.avgWeightLabel')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      step={0.5}
                      value={weightKg}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setWeightKg(val);
                        setPlateCalcWeightKg(val);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-12">
                    <input
                      type="text"
                      maxLength={220}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t('workouts.focus.notesPlaceholder')}
                      className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
                    />
                  </div>
                </div>
              </div>

              {!isOnline && (
                <div
                  role="status"
                  className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2 flex items-center gap-2 text-xs text-amber-200"
                >
                  <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{t('workouts.focus.offlineModeNotice')}</span>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs font-medium text-amber-400" role="alert">
                  {errorMsg}
                </p>
              )}
            </>
          )}
        </div>

        {/* Alt Aksiyon Çubuğu (Yalnızca Antrenman Sürerken) */}
        {!completedSummary && (
          <div className="px-5 py-4 border-t border-white/[0.08] bg-[#121416] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-[#94a3b8] tabular-nums">
              {t('workouts.focus.summaryFooter', {
                sets: Math.max(1, sessionMetrics.totalCompletedSets),
                weight:
                  setEntries.length > 0
                    ? sessionMetrics.heaviestWeightKg
                    : weightKg,
                minutes: Math.max(1, Math.round(elapsedSec / 60) || 1),
              })}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] hover:border-white/25 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish()}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {saving ? t('common.saving') : t('workouts.focus.finishBtn')}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
