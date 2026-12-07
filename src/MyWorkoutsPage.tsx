import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Dumbbell, Plus, Salad } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './contexts/AuthContext';
import { useGymStatus } from './contexts/GymStatusContext';
import type {
  RoutineStatus,
  SharedRoutineDoc,
  TrainerProgramDoc,
} from './types/fitness';
import { useFirestoreCollectionQuery } from './hooks/useFirestoreSubscriptionQuery';
import { useWorkoutLogs } from './hooks/useWorkoutLogs';
import { useWeightLogs } from './hooks/useWeightLogs';
import { useMemberCoaching } from './hooks/useMemberCoaching';
import { useNutritionData } from './hooks/useNutritionData';
import { applyProgressiveOverloadToRoutine } from './utils/progressiveOverload';
import DailyWaterWidget from './components/nutrition/DailyWaterWidget';
import WorkoutTrackerSection from './components/workouts/WorkoutTrackerSection';
import PerformanceAnalyticsSection from './components/workouts/PerformanceAnalyticsSection';
import MemberCoachingSection from './components/workouts/MemberCoachingSection';
import MonthlyChallengesSection from './components/challenges/MonthlyChallengesSection';
import ShareableSummaryModal from './components/workouts/ShareableSummaryModal';
import WorkoutFocusModeModal from './components/workouts/WorkoutFocusModeModal';
import MyRoutineCard from './components/workouts/MyRoutineCard';
import DeleteRoutineModal from './components/workouts/DeleteRoutineModal';
import {
  EmptyStateCard,
  LoadingSkeleton,
} from './components/common/StateFeedback';

export type { RoutineStatus, SharedRoutineDoc };

export default function MyWorkoutsPage() {
  const { currentUser } = useAuth();
  if (!currentUser) return null;
  return <MyWorkoutsContent user={currentUser} />;
}

function MyWorkoutsContent({ user }: { user: User }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    profileWeeklyDays,
    profileWeightKg,
    profileHeightCm,
    selectedGoal,
    userRole,
  } = useAuth();
  const { setEditingRoutine, openShareWorkout, membershipData } = useGymStatus();
  const qc = useQueryClient();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [routineToDelete, setRoutineToDelete] =
    useState<SharedRoutineDoc | null>(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [prefillRoutine, setPrefillRoutine] =
    useState<SharedRoutineDoc | null>(null);
  const [openFormSignal, setOpenFormSignal] = useState(0);
  const [summaryRoutine, setSummaryRoutine] =
    useState<SharedRoutineDoc | null>(null);
  const [focusModeOpen, setFocusModeOpen] = useState(false);
  const [focusModeRoutine, setFocusModeRoutine] =
    useState<SharedRoutineDoc | null>(null);

  const routinesQueryKey = ['myRoutines', user.uid] as const;
  const { data: routines, isLoading: loading } =
    useFirestoreCollectionQuery<SharedRoutineDoc>({
      queryKey: routinesQueryKey,
      firestorePath: 'sharedRoutines',
      buildQuery: () =>
        query(collection(db, 'sharedRoutines'), where('userId', '==', user.uid)),
      mapSnapshot: (snapshot) => {
        const list: SharedRoutineDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<SharedRoutineDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        list.sort(
          (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
        );
        return list;
      },
    });

  const {
    logs: workoutLogs,
    loading: logsLoading,
    saving: logSaving,
    deletingId: logDeletingId,
    pendingSyncCount,
    error: logError,
    stats: workoutStats,
    addWorkoutLog,
    deleteWorkoutLog,
    flushOfflineQueue,
  } = useWorkoutLogs(user);

  const {
    weightLogs,
    loading: weightLoading,
    saving: weightSaving,
    deletingId: weightDeletingId,
    pendingWeightSyncCount,
    error: weightError,
    addWeightLog,
    deleteWeightLog,
    flushWeightQueue,
  } = useWeightLogs(user);

  const {
    assignment: coachingAssignment,
    programs: coachingPrograms,
    feedbacks: coachingFeedbacks,
    progressNotes: coachingProgressNotes,
    appointments: coachingAppointments,
    unreadFeedbackCount,
    loading: coachingLoading,
    busyKey: coachingBusyKey,
    error: coachingError,
    markFeedbackRead,
    requestAppointment,
    cancelAppointment,
    rescheduleAppointment,
  } = useMemberCoaching(user);

  const {
    dailyWaterMl,
    effectiveTargets: nutritionTargets,
    busyId: nutritionBusyId,
    adjustWater,
    setWaterAmount,
  } = useNutritionData(
    user,
    selectedGoal,
    profileWeightKg,
    profileHeightCm,
    profileWeeklyDays
  );

  const statusMutation = useMutation({
    mutationFn: async ({
      routineId,
      newStatus,
    }: {
      routineId: string;
      newStatus: 'taslak' | 'onay bekliyor';
    }) => {
      await updateDoc(doc(db, 'sharedRoutines', routineId), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
    },
    onError: (error) => {
      console.error('Routine status update error:', error);
      setActionError(t('workouts.statusUpdateError'));
    },
    onSettled: () => {
      setUpdatingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (targetId: string) => {
      await deleteDoc(doc(db, 'sharedRoutines', targetId));
      return targetId;
    },
    onSuccess: (targetId) => {
      qc.setQueryData<SharedRoutineDoc[]>(routinesQueryKey, (prev = []) =>
        prev.filter((item) => item.id !== targetId)
      );
      setRoutineToDelete(null);
    },
    onError: (error) => {
      console.error('Routine delete error:', error);
      setActionError(t('workouts.deleteError'));
      setRoutineToDelete(null);
    },
    onSettled: () => {
      setUpdatingId(null);
    },
  });

  const handleLogTrainerProgram = (program: TrainerProgramDoc) => {
    setPrefillRoutine({
      id: program.id,
      userId: program.memberId,
      authorName: program.trainerName,
      title: program.title,
      durationMin: program.durationMin,
      targetDays: program.weeklyDays,
      category: program.category,
      goal: program.goal,
      equipments: program.equipments,
      steps: program.exercises,
      status: 'yayında',
    });
    document
      .getElementById('workout-tracker-anchor')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOwnerStatusChange = async (
    routine: SharedRoutineDoc,
    newStatus: 'taslak' | 'onay bekliyor'
  ) => {
    setActionError('');
    setActionSuccess('');
    setUpdatingId(routine.id);
    await statusMutation.mutateAsync({ routineId: routine.id, newStatus });
  };

  const handleConfirmDelete = async () => {
    if (!routineToDelete) return;
    setActionError('');
    setActionSuccess('');
    setUpdatingId(routineToDelete.id);
    await deleteMutation.mutateAsync(routineToDelete.id);
  };

  const handleAdvanceNextWeek = async (routine: SharedRoutineDoc) => {
    setActionError('');
    setActionSuccess('');
    setUpdatingId(routine.id);
    const progressed = applyProgressiveOverloadToRoutine(routine);
    const nextRoutineId = `routine_${Date.now()}`;
    const docPath = `sharedRoutines/${nextRoutineId}`;
    const authorName =
      user.displayName ||
      user.email?.split('@')[0] ||
      routine.authorName ||
      t('common.member');
    try {
      await setDoc(doc(db, 'sharedRoutines', nextRoutineId), {
        userId: user.uid,
        authorName: authorName.slice(0, 100),
        title: progressed.title,
        durationMin: progressed.durationMin,
        targetDays: progressed.targetDays,
        category: progressed.category,
        goal: progressed.goal,
        equipments: progressed.equipments,
        steps: progressed.steps,
        weekNumber: progressed.weekNumber,
        status: 'taslak',
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActionSuccess(
        t('workouts.overloadCreated', {
          title: progressed.title,
          week: progressed.weekNumber,
        })
      );
    } catch (err) {
      console.error('Progressive overload save error:', err);
      setActionError(t('workouts.overloadError'));
      handleFirestoreError(err, OperationType.CREATE, docPath);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[1000px] mx-auto px-6">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {t('workouts.eyebrow')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('workouts.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('workouts.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => navigate('/beslenme')}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Salad className="w-4 h-4 text-[#00ff66]" />
              <span>{t('workouts.nutritionBtn')}</span>
            </button>
            <button
              type="button"
              onClick={openShareWorkout}
              className="px-4 py-2.5 text-xs font-semibold bg-[#00ff66] text-[#121416] rounded-lg hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t('workouts.shareBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('common.backHome')}
            </button>
          </div>
        </div>

        <div id="workout-tracker-anchor">
          <WorkoutTrackerSection
            routines={routines}
            logs={workoutLogs}
            loading={logsLoading}
            saving={logSaving}
            deletingId={logDeletingId}
            pendingSyncCount={pendingSyncCount}
            error={logError}
            stats={workoutStats}
            prefillRoutine={prefillRoutine}
            openFormSignal={openFormSignal}
            onClearPrefill={() => setPrefillRoutine(null)}
            onAddLog={addWorkoutLog}
            onDeleteLog={deleteWorkoutLog}
            onSyncPending={flushOfflineQueue}
            onOpenFocusMode={() => {
              setFocusModeRoutine(routines[0] ?? null);
              setFocusModeOpen(true);
            }}
          />
        </div>

        <DailyWaterWidget
          variant="compact"
          dailyWaterMl={dailyWaterMl}
          waterTargetMl={nutritionTargets.waterTargetMl}
          waterBusy={Boolean(nutritionBusyId?.startsWith('water_'))}
          onAdjustWater={(delta) => adjustWater(delta)}
          onSetWaterAmount={(ml) => setWaterAmount(ml)}
          onOpenNutritionPage={() => navigate('/beslenme')}
        />

        <PerformanceAnalyticsSection
          logs={workoutLogs}
          weightLogs={weightLogs}
          weightLoading={weightLoading}
          weightSaving={weightSaving}
          weightDeletingId={weightDeletingId}
          pendingWeightSyncCount={pendingWeightSyncCount}
          weightError={weightError}
          weekSessions={workoutStats.weekSessions}
          weeklyStreak={workoutStats.weeklyStreak}
          weeklyTargetDays={profileWeeklyDays ?? 3}
          profileWeightKg={profileWeightKg}
          profileHeightCm={profileHeightCm}
          onAddWeightLog={addWeightLog}
          onDeleteWeightLog={deleteWeightLog}
          onSyncPendingWeight={flushWeightQueue}
          onRequestAddWorkoutLog={() => {
            setOpenFormSignal((prev) => prev + 1);
            document
              .getElementById('workout-tracker-anchor')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />

        <MonthlyChallengesSection
          currentUser={user}
          isAdmin={userRole === 'yonetici'}
          externalLogs={workoutLogs}
          externalCheckIns={membershipData.checkIns}
        />

        <MemberCoachingSection
          assignment={coachingAssignment}
          programs={coachingPrograms}
          feedbacks={coachingFeedbacks}
          progressNotes={coachingProgressNotes}
          appointments={coachingAppointments}
          unreadFeedbackCount={unreadFeedbackCount}
          loading={coachingLoading}
          busyKey={coachingBusyKey}
          error={coachingError}
          onLogTrainerProgram={handleLogTrainerProgram}
          onMarkFeedbackRead={markFeedbackRead}
          onRequestAppointment={requestAppointment}
          onCancelAppointment={cancelAppointment}
          onRescheduleAppointment={rescheduleAppointment}
        />

        <div className="mb-6 flex flex-wrap items-center gap-3 text-xs text-[#94a3b8]">
          <span>{t('workouts.statusLegend')}</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-500/15 text-slate-300 border border-slate-500/35 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            {t('workouts.statusDraft')}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/35 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            {t('workouts.statusPending')}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/40 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00ff66]" />
            {t('workouts.statusPublished')}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-500/15 text-red-400 border border-red-500/35 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
            {t('workouts.statusRejected')}
          </span>
        </div>

        {actionSuccess && (
          <div
            className="mb-6 p-3.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/35 text-xs text-[#00ff66] flex items-center gap-2"
            role="status"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {actionError && (
          <div
            className="mb-6 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center gap-2"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {loading ? (
          <LoadingSkeleton
            variant="rows"
            count={4}
            label={t('workouts.loadingRoutines')}
          />
        ) : routines.length === 0 ? (
          <EmptyStateCard
            icon={Dumbbell}
            title={t('workouts.emptyTitle')}
            description={t('workouts.emptyDesc')}
            actionLabel={t('workouts.shareBtn')}
            onAction={openShareWorkout}
          />
        ) : (
          <div className="space-y-5">
            {routines.map((routine) => (
              <MyRoutineCard
                key={routine.id}
                routine={routine}
                isBusy={updatingId === routine.id}
                onEdit={(selected) => {
                  setEditingRoutine(selected);
                  navigate('/paylas');
                }}
                onRequestDelete={setRoutineToDelete}
                onStatusChange={handleOwnerStatusChange}
                onLogCompleted={(r) => {
                  setPrefillRoutine(r);
                  document
                    .getElementById('workout-tracker-anchor')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                onOpenSummary={setSummaryRoutine}
                onStartFocusMode={(r) => {
                  setFocusModeRoutine(r);
                  setFocusModeOpen(true);
                }}
                onAdvanceNextWeek={(r) => void handleAdvanceNextWeek(r)}
              />
            ))}
          </div>
        )}
      </div>

      {routineToDelete && (
        <DeleteRoutineModal
          routine={routineToDelete}
          isDeleting={deleteMutation.isPending}
          onCancel={() => setRoutineToDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      {summaryRoutine && (
        <ShareableSummaryModal
          routine={summaryRoutine}
          weeklyStreak={workoutStats.weeklyStreak}
          completedSessionsCount={
            workoutLogs.filter(
              (l) =>
                l.routineId === summaryRoutine.id ||
                l.routineTitle.toLocaleLowerCase('tr-TR') ===
                  summaryRoutine.title.toLocaleLowerCase('tr-TR')
            ).length
          }
          onClose={() => setSummaryRoutine(null)}
        />
      )}

      <WorkoutFocusModeModal
        isOpen={focusModeOpen}
        routine={focusModeRoutine}
        saving={logSaving}
        weeklyStreak={workoutStats.weeklyStreak}
        athleteName={user.displayName || undefined}
        onClose={() => setFocusModeOpen(false)}
        onFinishWorkout={addWorkoutLog}
      />
    </section>
  );
}
