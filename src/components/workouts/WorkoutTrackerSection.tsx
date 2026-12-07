import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Plus,
  RefreshCw,
  Share2,
  Timer,
  Trash2,
  Weight,
  WifiOff,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SharedRoutineDoc } from '../../MyWorkoutsPage';
import type {
  MuscleGroup,
  RoutineCategory,
  WorkoutLogDoc,
} from '../../types/fitness';
import {
  getTodayDateString,
  type NewWorkoutLogInput,
} from '../../hooks/useWorkoutLogs';
import {
  inferMuscleGroup,
  MUSCLE_GROUPS,
} from '../../utils/progressAnalytics';
import {
  calculateOneRepMax,
  type WorkoutSummaryCardData,
} from '../../utils/gymTools';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';
import { EmptyStateCard, LoadingSkeleton } from '../common/StateFeedback';
import WorkoutCompletionSummaryCard from './tools/WorkoutCompletionSummaryCard';

interface WorkoutTrackerSectionProps {
  routines: SharedRoutineDoc[];
  logs: WorkoutLogDoc[];
  loading: boolean;
  saving: boolean;
  deletingId: string | null;
  pendingSyncCount?: number;
  error: string;
  stats: {
    weeklyStreak: number;
    isCurrentWeekActive: boolean;
    weekSessions: number;
    weekSets: number;
    weekMinutes: number;
    weekMaxWeight: number;
    totalSessions: number;
    totalSets: number;
    totalMinutes: number;
  };
  prefillRoutine?: SharedRoutineDoc | null;
  openFormSignal?: number;
  onClearPrefill?: () => void;
  onAddLog: (input: NewWorkoutLogInput) => Promise<boolean>;
  onDeleteLog: (logId: string) => Promise<void>;
  onSyncPending?: () => Promise<number>;
  onOpenFocusMode?: () => void;
}

const CATEGORIES: RoutineCategory[] = ['Kuvvet', 'Kardiyo', 'Isınma', 'Esneklik'];

export default function WorkoutTrackerSection({
  routines,
  logs,
  loading,
  saving,
  deletingId,
  pendingSyncCount = 0,
  error,
  stats,
  prefillRoutine,
  openFormSignal,
  onClearPrefill,
  onAddLog,
  onDeleteLog,
  onSyncPending,
  onOpenFocusMode,
}: WorkoutTrackerSectionProps) {
  const { t } = useTranslation();
  const [showForm, setShowForm] = useState(false);
  const [selectedRoutineId, setSelectedRoutineId] = useState('');
  const [routineTitle, setRoutineTitle] = useState('');
  const [category, setCategory] = useState<RoutineCategory>('Kuvvet');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('Göğüs');
  const [completedSets, setCompletedSets] = useState<number>(12);
  const [weightKg, setWeightKg] = useState<number>(40);
  const [durationMin, setDurationMin] = useState<number>(45);
  const [performedDate, setPerformedDate] = useState<string>(
    getTodayDateString()
  );
  const [notes, setNotes] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [historySummaryData, setHistorySummaryData] =
    useState<WorkoutSummaryCardData | null>(null);
  const summaryModalRef = useAccessibleModal({
    isOpen: Boolean(historySummaryData),
    onClose: () => setHistorySummaryData(null),
  });

  useEffect(() => {
    if (openFormSignal && openFormSignal > 0) {
      setShowForm(true);
      setSuccessMsg('');
    }
  }, [openFormSignal]);

  useEffect(() => {
    if (prefillRoutine) {
      setShowForm(true);
      setSelectedRoutineId(prefillRoutine.id);
      setRoutineTitle(prefillRoutine.title);
      setCategory(prefillRoutine.category);
      setDurationMin(prefillRoutine.durationMin || 45);
      setCompletedSets(Math.max(4, (prefillRoutine.steps?.length || 3) * 3));
      setSuccessMsg('');
    }
  }, [prefillRoutine]);

  const handleSelectRoutine = (id: string) => {
    setSelectedRoutineId(id);
    if (!id) return;
    const found = routines.find((r) => r.id === id);
    if (found) {
      setRoutineTitle(found.title);
      setCategory(found.category);
      setDurationMin(found.durationMin || 45);
      setCompletedSets(Math.max(4, (found.steps?.length || 3) * 3));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    const ok = await onAddLog({
      routineId: selectedRoutineId || undefined,
      routineTitle,
      category,
      muscleGroup,
      completedSets,
      weightKg,
      durationMin,
      performedDate,
      notes,
    });
    if (ok) {
      setSuccessMsg(t('workouts.tracker.logAdded'));
      setRoutineTitle('');
      setSelectedRoutineId('');
      setNotes('');
      setShowForm(false);
      onClearPrefill?.();
    }
  };

  return (
    <div className="mb-10 space-y-5">
      {pendingSyncCount > 0 && (
        <div
          role="status"
          className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-200"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {t('workouts.tracker.offlineQueueMsg', { count: pendingSyncCount })}
            </span>
          </div>
          {onSyncPending && (
            <button
              type="button"
              onClick={() => void onSyncPending()}
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-[#121416] font-semibold text-xs hover:bg-amber-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('workouts.tracker.syncNow')}</span>
            </button>
          )}
        </div>
      )}

      {/* Özet İstatistik Kartları & Haftalık Seri */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#1a1d20] border border-[#00ff66]/30 rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('workouts.tracker.weeklyStreakLabel')}
            </span>
            <p className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
              {t('workouts.tracker.weeksValue', { count: stats.weeklyStreak })}
            </p>
            <span className="text-[11px] text-[#94a3b8]">
              {stats.isCurrentWeekActive
                ? t('workouts.tracker.streakActive')
                : t('workouts.tracker.streakInactive')}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#00ff66]/15 border border-[#00ff66]/30 flex items-center justify-center text-[#00ff66] shrink-0">
            <Flame className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('workouts.tracker.thisWeekDoneLabel')}
            </span>
            <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
              {t('workouts.tracker.sessionsValue', { count: stats.weekSessions })}
            </p>
            <span className="text-[11px] text-[#94a3b8] tabular-nums">
              {t('workouts.tracker.setsMinutes', {
                sets: stats.weekSets,
                minutes: stats.weekMinutes,
              })}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#121416] border border-white/[0.08] flex items-center justify-center text-[#00ff66] shrink-0">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('workouts.tracker.thisWeekMaxWeight')}
            </span>
            <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
              {stats.weekMaxWeight > 0 ? `${stats.weekMaxWeight} kg` : '—'}
            </p>
            <span className="text-[11px] text-[#94a3b8]">
              {t('workouts.tracker.workloadTracking')}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#121416] border border-white/[0.08] flex items-center justify-center text-[#00ff66] shrink-0">
            <Weight className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-2.5">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('workouts.tracker.totalHistory')}
            </span>
            <p className="text-sm font-bold text-[#e2e8f0] tabular-nums">
              {t('workouts.tracker.totalWorkoutsSets', {
                sessions: stats.totalSessions,
                sets: stats.totalSets,
              })}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm((prev) => !prev);
                setSuccessMsg('');
              }}
              className="w-full px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {showForm
                  ? t('workouts.tracker.hideForm')
                  : t('workouts.tracker.addLogBtn')}
              </span>
            </button>
            {onOpenFocusMode && (
              <button
                type="button"
                onClick={onOpenFocusMode}
                className="w-full px-3 py-1.5 rounded-lg bg-[#121416] border border-[#38bdf8]/40 text-[#38bdf8] text-xs font-semibold hover:bg-[#38bdf8]/10 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Timer className="w-3.5 h-3.5" />
                <span>{t('workouts.tracker.focusModeTimerBtn')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {successMsg && (
        <div
          className="p-3.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs font-medium text-[#00ff66] flex items-center gap-2"
          role="status"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Yeni Antrenman Tamamlama Kaydı Formu */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#1a1d20] border border-[#00ff66]/30 rounded-xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#e2e8f0]">
                {t('workouts.tracker.formTitle')}
              </h2>
              <p className="text-xs text-[#94a3b8]">
                {t('workouts.tracker.formSubtitle')}
              </p>
            </div>
            {routines.length > 0 && (
              <div className="w-full sm:w-64">
                <select
                  aria-label={t('workouts.tracker.selectRoutineAria')}
                  value={selectedRoutineId}
                  onChange={(e) => handleSelectRoutine(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
                >
                  <option value="">
                    {t('workouts.tracker.selectRoutineOpt')}
                  </option>
                  {routines.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} (
                      {t(`common.categories.${r.category}`, {
                        defaultValue: r.category,
                      })}
                      )
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label
                htmlFor="log-title"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.nameLabel')}
              </label>
              <input
                id="log-title"
                type="text"
                required
                value={routineTitle}
                onChange={(e) => setRoutineTitle(e.target.value)}
                placeholder={t('workouts.tracker.namePlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="log-muscle"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.muscleLabel')}
              </label>
              <select
                id="log-muscle"
                value={muscleGroup}
                onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
              >
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {t(`common.muscles.${m.id}`, { defaultValue: m.label })}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="log-category"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.categoryLabel')}
              </label>
              <select
                id="log-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as RoutineCategory)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`common.categories.${c}`, { defaultValue: c })}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="log-date"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.dateLabel')}
              </label>
              <input
                id="log-date"
                type="date"
                required
                value={performedDate}
                onChange={(e) => setPerformedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="log-sets"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.setsLabel')}
              </label>
              <input
                id="log-sets"
                type="number"
                min={1}
                max={100}
                required
                value={completedSets}
                onChange={(e) => setCompletedSets(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="log-weight"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.weightLabel')}
              </label>
              <input
                id="log-weight"
                type="number"
                min={0}
                max={1000}
                step={0.5}
                required
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="log-duration"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.durationLabel')}
              </label>
              <input
                id="log-duration"
                type="number"
                min={1}
                max={600}
                required
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="log-notes"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('workouts.tracker.notesLabel')}
              </label>
              <input
                id="log-notes"
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('workouts.tracker.notesPlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-amber-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                onClearPrefill?.();
              }}
              className="px-4 py-2 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-white/25 cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? t('common.saving') : t('workouts.tracker.saveLogBtn')}
            </button>
          </div>
        </form>
      )}

      {/* Son Antrenman İlerleme Geçmişi */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#e2e8f0]">
              {t('workouts.tracker.historyTitle')}
            </h2>
            <p className="text-xs text-[#94a3b8]">
              {t('workouts.tracker.historySubtitle')}
            </p>
          </div>
          <span className="text-xs text-[#94a3b8] tabular-nums">
            {t('workouts.tracker.totalCount', { count: logs.length })}
          </span>
        </div>

        {loading ? (
          <LoadingSkeleton
            variant="rows"
            count={3}
            label={t('workouts.tracker.loadingHistory')}
          />
        ) : logs.length === 0 ? (
          <EmptyStateCard
            compact
            icon={Dumbbell}
            title={t('workouts.tracker.emptyHistoryTitle')}
            description={t('workouts.tracker.emptyHistoryDesc')}
          />
        ) : (
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {logs.slice(0, 15).map((item) => {
              const inferredMuscle = inferMuscleGroup(item);
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                      <span className="text-[#00ff66] font-semibold">
                        {t(`common.categories.${item.category}`, {
                          defaultValue: item.category,
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#e2e8f0]/85 font-medium">
                        {t(`common.muscles.${inferredMuscle}`, {
                          defaultValue: inferredMuscle,
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {item.performedDate}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#e2e8f0]">
                      {item.routineTitle}
                    </p>
                    {item.notes && (
                      <p className="text-xs text-[#94a3b8]">{item.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 self-start sm:self-center">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#cbd5e1] tabular-nums">
                      <span className="px-2.5 py-1 rounded bg-[#1a1d20] border border-white/[0.08]">
                        {item.completedSets} set
                      </span>
                      <span className="px-2.5 py-1 rounded bg-[#1a1d20] border border-white/[0.08]">
                        {item.weightKg} kg
                      </span>
                      <span className="px-2.5 py-1 rounded bg-[#1a1d20] border border-white/[0.08] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#00ff66]" />
                        {item.durationMin} {t('common.minShort')}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const est1Rm =
                          item.weightKg > 0
                            ? calculateOneRepMax(item.weightKg, 8).estimated1RM
                            : 0;
                        setHistorySummaryData({
                          title: item.routineTitle,
                          category: item.category,
                          categoryLabel: t(`common.categories.${item.category}`, {
                            defaultValue: item.category,
                          }),
                          muscleGroup: inferredMuscle,
                          muscleLabel: t(`common.muscles.${inferredMuscle}`, {
                            defaultValue: inferredMuscle,
                          }),
                          performedDate: item.performedDate,
                          durationMin: item.durationMin,
                          completedSets: item.completedSets,
                          totalVolumeKg: Math.round(
                            (Number(item.completedSets) || 1) *
                              (Number(item.weightKg) || 0) *
                              8
                          ),
                          heaviestWeightKg: item.weightKg,
                          bestEstimated1RM: est1Rm,
                          supersetCount: 0,
                          dropsetCount: 0,
                          weeklyStreak: stats.weeklyStreak,
                          highlightLines: item.notes ? [item.notes] : [],
                          notes: item.notes,
                        });
                      }}
                      className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#00ff66] hover:bg-[#00ff66]/10 transition-colors cursor-pointer"
                      aria-label={t('workouts.tracker.viewSummaryCardAria', {
                        title: item.routineTitle,
                      })}
                      title={t('workouts.card.summaryCardBtn')}
                    >
                      <Share2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => onDeleteLog(item.id)}
                      className="p-1.5 rounded-lg text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
                      aria-label={t('workouts.tracker.deleteLogAria', {
                        title: item.routineTitle,
                      })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {historySummaryData && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={t('workouts.tools.completionCard.historyTitle')}
          onClick={() => setHistorySummaryData(null)}
        >
          <div
            ref={summaryModalRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#16191c] border border-[#00ff66]/30 rounded-2xl p-5 sm:p-6 my-auto max-h-[92vh] overflow-y-auto focus:outline-none"
          >
            <WorkoutCompletionSummaryCard
              data={historySummaryData}
              isJustFinished={false}
              onClose={() => setHistorySummaryData(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
