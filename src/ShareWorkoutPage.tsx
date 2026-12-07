import React, { Suspense, lazy, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ArrowLeft, Check, FileText, Send, Sparkles } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { db } from './firebase';
import { useAuth } from './contexts/AuthContext';
import { useGymStatus } from './contexts/GymStatusContext';
import type {
  GoalId,
  RoutineCategory,
  RoutineStatus,
} from './types/fitness';
import {
  SharedRoutineFormSchema,
  type SharedRoutineFormValues,
} from '../shared/schemas/workoutSchemas';
import RoutineCategoryGoalSelector from './components/share/RoutineCategoryGoalSelector';
import RoutineEquipmentPicker from './components/share/RoutineEquipmentPicker';
import RoutineStepsEditor from './components/share/RoutineStepsEditor';

const AiRoutineGeneratorModal = lazy(
  () => import('./AiRoutineGeneratorModal')
);

export default function ShareWorkoutPage() {
  const { currentUser } = useAuth();
  if (!currentUser) return null;
  return <ShareWorkoutContent user={currentUser} />;
}

function ShareWorkoutContent({ user }: { user: User }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { editingRoutine: initialRoutine, setEditingRoutine } = useGymStatus();
  const isEditing = Boolean(initialRoutine);

  const handleGoHome = () => {
    setEditingRoutine(null);
    navigate('/');
  };

  const handleGoToMyWorkouts = () => {
    setEditingRoutine(null);
    navigate('/antrenmanlarim');
  };

  const [equipmentInput, setEquipmentInput] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SharedRoutineFormValues>({
    resolver: zodResolver(SharedRoutineFormSchema),
    defaultValues: {
      title: initialRoutine?.title ?? '',
      durationMin: initialRoutine?.durationMin ?? 45,
      targetDays: initialRoutine?.targetDays ?? 3,
      category: (initialRoutine?.category as RoutineCategory) ?? 'Kuvvet',
      goal: (initialRoutine?.goal as GoalId) ?? 'kas-gelistirme',
      equipments: initialRoutine?.equipments?.length
        ? [...initialRoutine.equipments]
        : [],
      steps:
        initialRoutine?.steps && initialRoutine.steps.length >= 2
          ? [...initialRoutine.steps]
          : ['', ''],
    },
  });

  const category = watch('category');
  const goal = watch('goal');
  const equipments = watch('equipments');
  const steps = watch('steps');

  useEffect(() => {
    if (initialRoutine) {
      reset({
        title: initialRoutine.title || '',
        durationMin: initialRoutine.durationMin || 45,
        targetDays: initialRoutine.targetDays || 3,
        category: initialRoutine.category || 'Kuvvet',
        goal: initialRoutine.goal || 'kas-gelistirme',
        equipments: initialRoutine.equipments?.length
          ? [...initialRoutine.equipments]
          : [],
        steps:
          initialRoutine.steps && initialRoutine.steps.length >= 2
            ? [...initialRoutine.steps]
            : ['', ''],
      });
    } else {
      reset({
        title: '',
        durationMin: 45,
        targetDays: 3,
        category: 'Kuvvet',
        goal: 'kas-gelistirme',
        equipments: [],
        steps: ['', ''],
      });
    }
    setEquipmentInput('');
    setSuccessMessage('');
    setSubmitError('');
  }, [initialRoutine, reset]);

  const authorName = user.displayName || user.email?.split('@')[0] || t('common.member');

  const handleAddEquipmentTag = () => {
    const trimmed = equipmentInput.trim().slice(0, 100);
    if (!trimmed) return;
    if (!equipments.includes(trimmed) && equipments.length < 20) {
      setValue('equipments', [...equipments, trimmed], {
        shouldValidate: true,
      });
    }
    setEquipmentInput('');
  };

  const handleRemoveEquipmentTag = (tagToRemove: string) => {
    setValue(
      'equipments',
      equipments.filter((t) => t !== tagToRemove),
      { shouldValidate: true }
    );
  };

  const handleStepChange = (index: number, value: string) => {
    const next = [...steps];
    next[index] = value;
    setValue('steps', next, { shouldValidate: true });
  };

  const handleAddStepField = () => {
    if (steps.length < 25) {
      setValue('steps', [...steps, '']);
    }
  };

  const handleRemoveStepField = (index: number) => {
    if (steps.length <= 2) return;
    setValue(
      'steps',
      steps.filter((_, i) => i !== index),
      { shouldValidate: true }
    );
  };

  const persistRoutine = async (
    values: SharedRoutineFormValues,
    requestedStatus: 'taslak' | 'onay bekliyor'
  ) => {
    setSuccessMessage('');
    setSubmitError('');

    const wasPublishedOrRejected =
      initialRoutine &&
      (initialRoutine.status === 'yayında' ||
        initialRoutine.status === 'reddedildi');

    const finalStatus: RoutineStatus = wasPublishedOrRejected
      ? 'onay bekliyor'
      : requestedStatus;

    if (initialRoutine) {
      try {
        await updateDoc(doc(db, 'sharedRoutines', initialRoutine.id), {
          title: values.title,
          durationMin: values.durationMin,
          targetDays: values.targetDays,
          category: values.category,
          goal: values.goal,
          equipments: values.equipments,
          steps: values.steps,
          status: finalStatus,
          updatedAt: serverTimestamp(),
        });

        setSuccessMessage(
          finalStatus === 'onay bekliyor'
            ? t('shareWorkout.submittedToast')
            : t('shareWorkout.draftUpdatedToast')
        );

        setTimeout(() => {
          handleGoToMyWorkouts();
        }, 900);
      } catch (error) {
        console.error('Routine update error:', error);
        setSubmitError(t('shareWorkout.updateError'));
      }
      return;
    }

    const routineId = `routine_${Date.now()}`;
    try {
      await setDoc(doc(db, 'sharedRoutines', routineId), {
        userId: user.uid,
        authorName: authorName.slice(0, 100),
        title: values.title,
        durationMin: values.durationMin,
        targetDays: values.targetDays,
        category: values.category,
        goal: values.goal,
        equipments: values.equipments,
        steps: values.steps,
        status: finalStatus,
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSuccessMessage(
        finalStatus === 'onay bekliyor'
          ? t('shareWorkout.submittedToast')
          : t('shareWorkout.draftSavedToast')
      );

      reset({
        title: '',
        durationMin: 45,
        targetDays: 3,
        category: 'Kuvvet',
        goal: 'kas-gelistirme',
        equipments: [],
        steps: ['', ''],
      });
      setEquipmentInput('');
    } catch (error) {
      console.error('Routine create error:', error);
      setSubmitError(t('shareWorkout.saveError'));
    }
  };

  const triggerSave = (requestedStatus: 'taslak' | 'onay bekliyor') => {
    const pendingTag = equipmentInput.trim().slice(0, 100);
    if (pendingTag && !equipments.includes(pendingTag) && equipments.length < 20) {
      setValue('equipments', [...equipments, pendingTag], {
        shouldValidate: true,
      });
      setEquipmentInput('');
    }
    const cleanedSteps = steps.map((s) => s.trim()).filter(Boolean);
    if (cleanedSteps.length >= 2) {
      setValue('steps', cleanedSteps, { shouldValidate: true });
    }
    void handleSubmit((data) => persistRoutine(data, requestedStatus))();
  };

  const equipmentsError =
    errors.equipments?.message ||
    (Array.isArray(errors.equipments)
      ? errors.equipments.find((item) => item?.message)?.message
      : undefined);

  const stepsError =
    errors.steps?.message ||
    (Array.isArray(errors.steps)
      ? errors.steps.find((item) => item?.message)?.message
      : undefined);

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[900px] mx-auto px-6">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {isEditing
                ? t('shareWorkout.eyebrowEdit', { name: authorName })
                : t('shareWorkout.eyebrowCreate', { name: authorName })}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {isEditing ? t('shareWorkout.titleEdit') : t('shareWorkout.titleCreate')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {isEditing
                ? t('shareWorkout.subtitleEdit')
                : t('shareWorkout.subtitleCreate')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setIsAiModalOpen(true)}
              className="px-4 py-2.5 text-xs font-semibold bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/40 rounded-lg hover:bg-[#00ff66] hover:text-[#121416] transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('shareWorkout.fillWithAiBtn')}</span>
            </button>
            <button
              type="button"
              onClick={handleGoToMyWorkouts}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('shareWorkout.myWorkoutsBtn')}</span>
            </button>
            <button
              type="button"
              onClick={handleGoHome}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('common.backHome')}
            </button>
          </div>
        </div>

        {isAiModalOpen && (
          <Suspense fallback={null}>
            <AiRoutineGeneratorModal
              isOpen={isAiModalOpen}
              onClose={() => setIsAiModalOpen(false)}
              currentUser={user}
              onUseInShare={(plan) => {
                setValue('title', plan.title, { shouldValidate: true });
                setValue('durationMin', plan.durationMin, {
                  shouldValidate: true,
                });
                setValue('targetDays', plan.targetDays, {
                  shouldValidate: true,
                });
                setValue('category', plan.category, { shouldValidate: true });
                setValue('equipments', plan.equipments, {
                  shouldValidate: true,
                });
                setValue('steps', plan.steps, { shouldValidate: true });
                setSuccessMessage(t('shareWorkout.aiAppliedToast'));
              }}
              onSaveSuccess={handleGoToMyWorkouts}
            />
          </Suspense>
        )}

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 sm:p-8 space-y-6">
          {isEditing && initialRoutine && (
            <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.1] flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8]">
              <span>
                {t('shareWorkout.currentStatusLabel')}{' '}
                <strong className="text-[#00ff66]">
                  {initialRoutine.status === 'yayında'
                    ? t('workouts.statusPublished')
                    : initialRoutine.status === 'onay bekliyor'
                    ? t('workouts.statusPending')
                    : initialRoutine.status === 'reddedildi'
                    ? t('workouts.statusRejected')
                    : t('workouts.statusDraft')}
                </strong>
              </span>
              {(initialRoutine.status === 'yayında' ||
                initialRoutine.status === 'reddedildi') && (
                <span className="text-amber-300 font-medium">
                  {t('shareWorkout.reapprovalNotice')}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            <div className="sm:col-span-6">
              <label
                htmlFor="routine-title"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('shareWorkout.titleLabel')}
              </label>
              <input
                id="routine-title"
                type="text"
                placeholder={t('shareWorkout.titlePlaceholder')}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
                {...register('title')}
              />
              {errors.title?.message && (
                <p
                  className="mt-1.5 text-xs font-medium text-amber-400"
                  role="alert"
                >
                  {errors.title.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="routine-duration"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('shareWorkout.durationLabel')}
              </label>
              <input
                id="routine-duration"
                type="number"
                min={1}
                max={600}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
                {...register('durationMin', { valueAsNumber: true })}
              />
              {errors.durationMin?.message && (
                <p
                  className="mt-1.5 text-xs font-medium text-amber-400"
                  role="alert"
                >
                  {errors.durationMin.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="routine-days"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('shareWorkout.daysLabel')}
              </label>
              <input
                id="routine-days"
                type="number"
                min={1}
                max={7}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
                {...register('targetDays', { valueAsNumber: true })}
              />
              {errors.targetDays?.message && (
                <p
                  className="mt-1.5 text-xs font-medium text-amber-400"
                  role="alert"
                >
                  {errors.targetDays.message}
                </p>
              )}
            </div>
          </div>

          <RoutineCategoryGoalSelector
            category={category}
            goal={goal}
            onChangeCategory={(nextCat) =>
              setValue('category', nextCat, { shouldValidate: true })
            }
            onChangeGoal={(nextGoal) =>
              setValue('goal', nextGoal, { shouldValidate: true })
            }
          />

          <RoutineEquipmentPicker
            equipments={equipments}
            equipmentInput={equipmentInput}
            onChangeEquipmentInput={setEquipmentInput}
            onAddTag={handleAddEquipmentTag}
            onRemoveTag={handleRemoveEquipmentTag}
            errorMessage={equipmentsError}
          />

          <RoutineStepsEditor
            steps={steps}
            onStepChange={handleStepChange}
            onAddStep={handleAddStepField}
            onRemoveStep={handleRemoveStepField}
            errorMessage={stepsError}
          />

          {successMessage && (
            <div
              className="p-3.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs font-medium text-[#00ff66] flex items-center gap-2"
              role="status"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {submitError && (
            <div
              className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs font-medium text-amber-300"
              role="alert"
            >
              {submitError}
            </div>
          )}

          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-end gap-3.5">
            {(!isEditing ||
              (initialRoutine?.status !== 'yayında' &&
                initialRoutine?.status !== 'reddedildi')) && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => triggerSave('taslak')}
                className="px-5 py-3 rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.14] hover:border-[#00ff66] text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
              >
                <FileText className="w-4 h-4 text-[#00ff66]" />
                <span>{t('shareWorkout.saveDraftBtn')}</span>
              </button>
            )}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => triggerSave('onay bekliyor')}
              className="px-6 py-3 rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>
                {isEditing
                  ? initialRoutine?.status === 'yayında' ||
                    initialRoutine?.status === 'reddedildi'
                    ? t('shareWorkout.saveReapproveBtn')
                    : t('shareWorkout.sendChangesBtn')
                  : t('shareWorkout.submitApprovalBtn')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
