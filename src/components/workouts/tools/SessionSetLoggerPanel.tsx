import React, { useMemo, useState } from 'react';
import {
  Layers,
  Link2,
  Plus,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  calculateOneRepMax,
  computeEntryVolumeKg,
  type DropStage,
  type SetKind,
  type WorkoutSetEntry,
} from '../../../utils/gymTools';

interface SessionSetLoggerPanelProps {
  routineSteps?: string[];
  defaultExerciseName: string;
  workingWeightKg: number;
  onWorkingWeightChange: (nextWeight: number) => void;
  entries: WorkoutSetEntry[];
  elapsedSec: number;
  onAddEntry: (entry: WorkoutSetEntry) => void;
  onRemoveEntry: (id: string) => void;
  onOpenPlateCalculatorWithWeight?: (weightKg: number) => void;
}

export default function SessionSetLoggerPanel({
  routineSteps = [],
  defaultExerciseName,
  workingWeightKg,
  onWorkingWeightChange,
  entries,
  elapsedSec,
  onAddEntry,
  onRemoveEntry,
  onOpenPlateCalculatorWithWeight,
}: SessionSetLoggerPanelProps) {
  const { t } = useTranslation();
  const [setKind, setSetKind] = useState<SetKind>('normal');
  const [exerciseName, setExerciseName] = useState(defaultExerciseName);
  const [reps, setReps] = useState<number>(10);

  // Superset state
  const [pairedExercise, setPairedExercise] = useState('');
  const [pairedWeightKg, setPairedWeightKg] = useState<number>(
    Math.max(10, Math.round((workingWeightKg * 0.7) / 2.5) * 2.5)
  );
  const [pairedReps, setPairedReps] = useState<number>(12);

  // Dropset state
  const [dropStages, setDropStages] = useState<DropStage[]>(() => [
    { weightKg: workingWeightKg || 60, reps: 8 },
    {
      weightKg: Math.max(5, Math.round(((workingWeightKg || 60) * 0.8) / 2.5) * 2.5),
      reps: 10,
    },
    {
      weightKg: Math.max(5, Math.round(((workingWeightKg || 60) * 0.6) / 2.5) * 2.5),
      reps: 12,
    },
  ]);

  const routineExerciseSuggestions = useMemo(() => {
    return routineSteps
      .map((s) => s.split(':')[0]?.trim() || s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 6);
  }, [routineSteps]);

  const handleKindChange = (nextKind: SetKind) => {
    setSetKind(nextKind);
    if (nextKind === 'dropset') {
      const base = Math.max(10, workingWeightKg || 40);
      setDropStages([
        { weightKg: base, reps: Math.max(6, reps || 8) },
        {
          weightKg: Math.max(5, Math.round((base * 0.8) / 2.5) * 2.5),
          reps: 10,
        },
        {
          weightKg: Math.max(5, Math.round((base * 0.6) / 2.5) * 2.5),
          reps: 12,
        },
      ]);
    }
  };

  const handleAddDropStage = () => {
    setDropStages((prev) => {
      if (prev.length >= 5) return prev;
      const last = prev[prev.length - 1] || { weightKg: 40, reps: 10 };
      const nextWeight = Math.max(
        2.5,
        Math.round((last.weightKg * 0.8) / 2.5) * 2.5
      );
      return [...prev, { weightKg: nextWeight, reps: Math.min(30, last.reps + 2) }];
    });
  };

  const handleRemoveDropStage = (idx: number) => {
    setDropStages((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleUpdateDropStage = (
    idx: number,
    field: 'weightKg' | 'reps',
    val: number
  ) => {
    setDropStages((prev) =>
      prev.map((st, i) =>
        i === idx
          ? {
              ...st,
              [field]:
                field === 'weightKg'
                  ? Math.max(0, Math.min(600, val))
                  : Math.max(1, Math.min(50, Math.round(val) || 1)),
            }
          : st
      )
    );
  };

  const handleSubmitEntry = () => {
    const primaryName =
      exerciseName.trim() ||
      defaultExerciseName ||
      t('workouts.tools.setLogger.defaultExercise');

    const newEntry: WorkoutSetEntry = {
      id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      exerciseName: primaryName,
      kind: setKind,
      weightKg: Math.max(0, Number(workingWeightKg) || 0),
      reps: Math.max(1, Math.round(Number(reps) || 1)),
      loggedAtSec: elapsedSec,
    };

    if (setKind === 'superset') {
      newEntry.pairedExercise =
        pairedExercise.trim() || t('workouts.tools.setLogger.defaultPairedExercise');
      newEntry.pairedWeightKg = Math.max(0, Number(pairedWeightKg) || 0);
      newEntry.pairedReps = Math.max(1, Math.round(Number(pairedReps) || 1));
    } else if (setKind === 'dropset') {
      newEntry.dropStages = dropStages.map((s) => ({
        weightKg: Math.max(0, Number(s.weightKg) || 0),
        reps: Math.max(1, Math.round(Number(s.reps) || 1)),
      }));
      newEntry.weightKg = newEntry.dropStages[0]?.weightKg ?? workingWeightKg;
      newEntry.reps = newEntry.dropStages[0]?.reps ?? reps;
    }

    onAddEntry(newEntry);
  };

  return (
    <div
      className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-4"
      data-testid="session-set-logger-panel"
    >
      {/* Üst Başlık ve Mod Seçici (Normal / Superset / Dropset) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[#00ff66]" />
          <span>{t('workouts.tools.setLogger.title')}</span>
        </span>

        <div
          role="group"
          aria-label={t('workouts.tools.setLogger.modeGroupAria')}
          className="inline-flex rounded-lg bg-[#1a1d20] border border-white/[0.08] p-0.5"
        >
          {(
            [
              { id: 'normal', labelKey: 'workouts.tools.setLogger.modeNormal' },
              {
                id: 'superset',
                labelKey: 'workouts.tools.setLogger.modeSuperset',
              },
              { id: 'dropset', labelKey: 'workouts.tools.setLogger.modeDropset' },
            ] as const
          ).map((mode) => {
            const active = setKind === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleKindChange(mode.id)}
                className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? mode.id === 'superset'
                      ? 'bg-[#38bdf8] text-[#121416]'
                      : mode.id === 'dropset'
                      ? 'bg-amber-400 text-[#121416]'
                      : 'bg-[#00ff66] text-[#121416]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {t(mode.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Program Hareketi Hızlı Seçim */}
      {routineExerciseSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#94a3b8] mr-1">
            {t('workouts.tools.setLogger.quickPick')}:
          </span>
          {routineExerciseSuggestions.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setExerciseName(ex)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer truncate max-w-[180px] ${
                exerciseName === ex
                  ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                  : 'bg-[#1a1d20] border-white/[0.08] text-[#cbd5e1] hover:border-white/20'
              }`}
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      {/* Aktif Set Giriş Formu */}
      {setKind !== 'dropset' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-6">
              <label
                htmlFor="set-logger-exercise"
                className="block text-[11px] text-[#94a3b8] mb-1"
              >
                {setKind === 'superset'
                  ? t('workouts.tools.setLogger.exerciseA1Label')
                  : t('workouts.tools.setLogger.exerciseLabel')}
              </label>
              <input
                id="set-logger-exercise"
                type="text"
                maxLength={80}
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                placeholder={t('workouts.tools.setLogger.exercisePlaceholder')}
                className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="set-logger-weight"
                className="block text-[11px] text-[#94a3b8] mb-1"
              >
                {t('workouts.tools.setLogger.weightLabel')}
              </label>
              <input
                id="set-logger-weight"
                type="number"
                min={0}
                max={600}
                step={2.5}
                value={workingWeightKg}
                onChange={(e) =>
                  onWorkingWeightChange(Math.max(0, Number(e.target.value) || 0))
                }
                className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="set-logger-reps"
                className="block text-[11px] text-[#94a3b8] mb-1"
              >
                {t('workouts.tools.setLogger.repsLabel')}
              </label>
              <input
                id="set-logger-reps"
                type="number"
                min={1}
                max={50}
                step={1}
                value={reps}
                onChange={(e) =>
                  setReps(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                }
                className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>
          </div>

          {setKind === 'superset' && (
            <div className="pt-2.5 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-6">
                <label
                  htmlFor="set-logger-paired-exercise"
                  className="block text-[11px] text-[#38bdf8] font-medium mb-1"
                >
                  {t('workouts.tools.setLogger.exerciseA2Label')}
                </label>
                <input
                  id="set-logger-paired-exercise"
                  type="text"
                  maxLength={80}
                  value={pairedExercise}
                  onChange={(e) => setPairedExercise(e.target.value)}
                  placeholder={t(
                    'workouts.tools.setLogger.pairedExercisePlaceholder'
                  )}
                  className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-[#38bdf8]/35 text-xs text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8]"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="set-logger-paired-weight"
                  className="block text-[11px] text-[#94a3b8] mb-1"
                >
                  {t('workouts.tools.setLogger.weightLabel')}
                </label>
                <input
                  id="set-logger-paired-weight"
                  type="number"
                  min={0}
                  max={600}
                  step={2.5}
                  value={pairedWeightKg}
                  onChange={(e) =>
                    setPairedWeightKg(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8] tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="set-logger-paired-reps"
                  className="block text-[11px] text-[#94a3b8] mb-1"
                >
                  {t('workouts.tools.setLogger.repsLabel')}
                </label>
                <input
                  id="set-logger-paired-reps"
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={pairedReps}
                  onChange={(e) =>
                    setPairedReps(
                      Math.max(1, Math.min(50, Number(e.target.value) || 1))
                    )
                  }
                  className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8] tabular-nums"
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Dropset Kademeleri */
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-8">
              <label
                htmlFor="dropset-exercise-name"
                className="block text-[11px] text-amber-300 font-medium mb-1"
              >
                {t('workouts.tools.setLogger.dropsetExerciseLabel')}
              </label>
              <input
                id="dropset-exercise-name"
                type="text"
                maxLength={80}
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                placeholder={t('workouts.tools.setLogger.exercisePlaceholder')}
                className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-amber-400/35 text-xs text-[#e2e8f0] focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="sm:col-span-4 flex justify-end">
              <button
                type="button"
                onClick={handleAddDropStage}
                disabled={dropStages.length >= 5}
                className="min-h-[42px] w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-amber-400/40 text-amber-300 text-xs font-semibold hover:bg-amber-400/10 transition-colors cursor-pointer disabled:opacity-45 inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('workouts.tools.setLogger.addDropStageBtn')}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {dropStages.map((stage, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center bg-[#181b1e] border border-white/[0.06] rounded-lg px-2.5 py-2"
              >
                <span className="col-span-3 text-[11px] font-semibold text-amber-300 tabular-nums">
                  {t('workouts.tools.setLogger.dropStageLabel', {
                    index: idx + 1,
                  })}
                </span>
                <div className="col-span-4 flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={600}
                    step={2.5}
                    aria-label={t('workouts.tools.setLogger.dropStageWeightAria', {
                      index: idx + 1,
                    })}
                    value={stage.weightKg}
                    onChange={(e) =>
                      handleUpdateDropStage(
                        idx,
                        'weightKg',
                        Number(e.target.value) || 0
                      )
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#121416] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] tabular-nums"
                  />
                  <span className="text-[11px] text-[#94a3b8]">kg</span>
                </div>
                <div className="col-span-4 flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={1}
                    aria-label={t('workouts.tools.setLogger.dropStageRepsAria', {
                      index: idx + 1,
                    })}
                    value={stage.reps}
                    onChange={(e) =>
                      handleUpdateDropStage(
                        idx,
                        'reps',
                        Number(e.target.value) || 1
                      )
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#121416] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] tabular-nums"
                  />
                  <span className="text-[11px] text-[#94a3b8]">
                    {t('workouts.tools.setLogger.repsShort')}
                  </span>
                </div>
                <div className="col-span-1 flex justify-end">
                  {dropStages.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveDropStage(idx)}
                      aria-label={t('workouts.tools.setLogger.removeDropStageAria')}
                      className="p-1 text-[#94a3b8] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Kaydet & Plaka Hesaplayıcı Kısayolu */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {onOpenPlateCalculatorWithWeight ? (
          <button
            type="button"
            onClick={() => onOpenPlateCalculatorWithWeight(workingWeightKg)}
            className="text-[11px] font-semibold text-[#38bdf8] hover:underline cursor-pointer tabular-nums"
          >
            {t('workouts.tools.setLogger.checkPlatesLink', {
              kg: workingWeightKg,
            })}
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={handleSubmitEntry}
          className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            setKind === 'superset'
              ? 'bg-[#38bdf8] text-[#121416] hover:bg-sky-300'
              : setKind === 'dropset'
              ? 'bg-amber-400 text-[#121416] hover:bg-amber-300'
              : 'bg-[#00ff66] text-[#121416] hover:bg-[#10b981]'
          }`}
        >
          {setKind === 'superset' ? (
            <Link2 className="w-3.5 h-3.5" />
          ) : setKind === 'dropset' ? (
            <TrendingDown className="w-3.5 h-3.5" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          <span>
            {setKind === 'superset'
              ? t('workouts.tools.setLogger.logSupersetBtn')
              : setKind === 'dropset'
              ? t('workouts.tools.setLogger.logDropsetBtn')
              : t('workouts.tools.setLogger.logNormalBtn')}
          </span>
        </button>
      </div>

      {/* Kaydedilen Set Akışı */}
      {entries.length > 0 && (
        <div className="pt-3 border-t border-white/[0.08] space-y-2 max-h-48 overflow-y-auto pr-1">
          {entries.map((entry, idx) => {
            const vol = computeEntryVolumeKg(entry);
            const est1RM =
              entry.weightKg > 0
                ? calculateOneRepMax(entry.weightKg, entry.reps).estimated1RM
                : 0;
            return (
              <div
                key={entry.id}
                className="p-2.5 rounded-lg bg-[#181b1e] border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#94a3b8] tabular-nums">
                    <span>#{idx + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        entry.kind === 'superset'
                          ? 'text-[#38bdf8] font-semibold'
                          : entry.kind === 'dropset'
                          ? 'text-amber-300 font-semibold'
                          : 'text-[#00ff66] font-semibold'
                      }
                    >
                      {entry.kind === 'superset'
                        ? t('workouts.tools.setLogger.modeSuperset')
                        : entry.kind === 'dropset'
                        ? t('workouts.tools.setLogger.modeDropset')
                        : t('workouts.tools.setLogger.modeNormal')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{vol.toLocaleString('tr-TR')} kg hacim</span>
                    {est1RM > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>~1RM {est1RM} kg</span>
                      </>
                    )}
                  </div>

                  {entry.kind === 'superset' ? (
                    <p className="text-xs font-semibold text-[#e2e8f0] truncate tabular-nums">
                      {entry.exerciseName} ({entry.weightKg} kg × {entry.reps}) +{' '}
                      {entry.pairedExercise} ({entry.pairedWeightKg} kg ×{' '}
                      {entry.pairedReps})
                    </p>
                  ) : entry.kind === 'dropset' && entry.dropStages ? (
                    <p className="text-xs font-semibold text-[#e2e8f0] truncate tabular-nums">
                      {entry.exerciseName}:{' '}
                      {entry.dropStages
                        .map((st) => `${st.weightKg}kg×${st.reps}`)
                        .join(' → ')}
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-[#e2e8f0] truncate tabular-nums">
                      {entry.exerciseName} · {entry.weightKg} kg × {entry.reps}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveEntry(entry.id)}
                  aria-label={t('workouts.tools.setLogger.removeEntryAria')}
                  className="p-1.5 rounded text-[#94a3b8] hover:text-red-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
