import React from 'react';
import type { User } from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import { MessageSquareText, Sparkles } from 'lucide-react';
import {
  useAiRoutineGenerator,
  type AiModalTab,
} from './hooks/useAiRoutineGenerator';
import { useAccessibleModal } from './hooks/useAccessibleModal';
import AiAuthGate from './components/ai/AiAuthGate';
import AiPlanConfigForm from './components/ai/AiPlanConfigForm';
import AiGeneratedPlanCard from './components/ai/AiGeneratedPlanCard';
import AiFormCoachTab from './components/ai/AiFormCoachTab';
import type { GeneratedWorkoutPlan, GoalId, LevelType } from './types/fitness';
import { useOptionalAuth } from './contexts/AuthContext';
import { useOptionalGymStatus } from './contexts/GymStatusContext';

interface AiRoutineGeneratorModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  currentUser?: User | null;
  defaultGoal?: GoalId;
  defaultLevel?: LevelType;
  initialTab?: AiModalTab;
  initialEquipmentName?: string;
  onUseInShare?: (plan: GeneratedWorkoutPlan) => void;
  onSaveSuccess?: () => void;
  onGoToLogin?: () => void;
  onGoToRegister?: () => void;
}

export default function AiRoutineGeneratorModal({
  isOpen: isOpenProp,
  onClose: onCloseProp,
  currentUser: currentUserProp,
  defaultGoal: defaultGoalProp,
  defaultLevel: defaultLevelProp,
  initialTab: initialTabProp,
  initialEquipmentName: initialEquipmentNameProp,
  onUseInShare: onUseInShareProp,
  onSaveSuccess: onSaveSuccessProp,
  onGoToLogin: onGoToLoginProp,
  onGoToRegister: onGoToRegisterProp,
}: AiRoutineGeneratorModalProps = {}) {
  const { t } = useTranslation();
  const authCtx = useOptionalAuth();
  const gymCtx = useOptionalGymStatus();

  const isOpen = isOpenProp ?? gymCtx?.isAiModalOpen ?? false;
  const onClose = onCloseProp ?? gymCtx?.closeAiModal ?? (() => {});
  const currentUser =
    currentUserProp !== undefined
      ? currentUserProp
      : (authCtx?.currentUser ?? null);
  const defaultGoal = defaultGoalProp ?? authCtx?.selectedGoal ?? 'baslangic';
  const defaultLevel =
    defaultLevelProp ?? authCtx?.selectedLevel ?? 'Başlangıç';
  const initialTab = initialTabProp ?? gymCtx?.aiModalInitialTab ?? 'plan';
  const initialEquipmentName =
    initialEquipmentNameProp !== undefined
      ? initialEquipmentNameProp
      : gymCtx?.aiModalEquipment;

  const onSaveSuccess =
    onSaveSuccessProp ??
    (() => {
      if (currentUser) {
        authCtx?.navigateTo('/antrenmanlarim');
      }
    });

  const onGoToLogin =
    onGoToLoginProp ??
    (() => {
      onClose();
      authCtx?.navigateTo('/giris');
    });

  const onGoToRegister =
    onGoToRegisterProp ??
    (() => {
      onClose();
      authCtx?.navigateTo('/kayit');
    });

  const {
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
  } = useAiRoutineGenerator({
    isOpen,
    currentUser,
    defaultGoal,
    defaultLevel,
    initialTab,
    initialEquipmentName,
    onSaveSuccess,
  });

  const isBusy = isLoading || coachLoading;

  const modalRef = useAccessibleModal({
    isOpen,
    onClose,
    disableClose: isBusy,
  });

  if (!isOpen) return null;

  const handleSendToShare = () => {
    if (!generatedPlan) return;
    if (onUseInShareProp) {
      onUseInShareProp(generatedPlan);
    } else if (gymCtx) {
      gymCtx.setEditingRoutine({
        id: `ai_${Date.now()}`,
        userId: currentUser?.uid || '',
        authorName: authCtx?.userDisplayName || t('common.member'),
        title: generatedPlan.title,
        durationMin: generatedPlan.durationMin,
        targetDays: generatedPlan.targetDays,
        category: generatedPlan.category,
        equipments: generatedPlan.equipments,
        steps: generatedPlan.steps,
        status: 'taslak',
      });
      authCtx?.navigateTo('/paylas');
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-modal-title"
      onClick={() => !isBusy && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-[#1a1d20] border border-white/10 rounded-2xl shadow-2xl p-6 sm:p-8 my-8 text-[#e2e8f0] focus:outline-none"
      >
        <div className="flex items-start justify-between pb-4 border-b border-white/[0.08] mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00ff66]/15 border border-[#00ff66]/30 flex items-center justify-center text-[#00ff66] shrink-0">
              {activeTab === 'form-coach' ? (
                <MessageSquareText className="w-5 h-5" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="ai-modal-title"
                  className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#e2e8f0]"
                >
                  {activeTab === 'form-coach'
                    ? t('aiModal.titleCoach')
                    : t('aiModal.titlePlan')}
                </h3>
                <span className="text-[11px] font-semibold text-[#00ff66] uppercase tracking-wider">
                  {t('aiModal.badge')}
                </span>
                {currentUser && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      isLimitReached
                        ? 'text-red-400'
                        : quota.remaining <= 3
                          ? 'text-amber-300'
                          : 'text-[#00ff66]'
                    }`}
                  >
                    {isQuotaLoading
                      ? t('aiModal.quotaLoading')
                      : isLimitReached
                        ? t('aiModal.quotaLimitReached')
                        : t('aiModal.quotaRemaining', {
                            remaining: quota.remaining,
                            limit: quota.dailyLimit,
                          })}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
                {activeTab === 'form-coach'
                  ? t('aiModal.subtitleCoach')
                  : t('aiModal.subtitlePlan')}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.06] transition-colors cursor-pointer disabled:opacity-40"
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </div>

        <div
          role="tablist"
          aria-label={t('aiModal.tablistAria')}
          className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#121416] border border-white/[0.08] mb-5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'plan'}
            onClick={() => setActiveTab('plan')}
            className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'plan'
                ? 'bg-[#00ff66] text-[#121416]'
                : 'text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t('aiModal.tabPlan')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'form-coach'}
            onClick={() => setActiveTab('form-coach')}
            className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'form-coach'
                ? 'bg-[#00ff66] text-[#121416]'
                : 'text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            <MessageSquareText className="w-4 h-4 shrink-0" />
            <span>{t('aiModal.tabCoach')}</span>
          </button>
        </div>

        {!currentUser ? (
          <AiAuthGate
            onClose={onClose}
            onGoToLogin={onGoToLogin}
            onGoToRegister={onGoToRegister}
          />
        ) : activeTab === 'plan' ? (
          <>
            <AiPlanConfigForm
              goal={goal}
              onChangeGoal={setGoal}
              level={level}
              onChangeLevel={setLevel}
              durationMin={durationMin}
              onChangeDurationMin={setDurationMin}
              targetDays={targetDays}
              onChangeTargetDays={setTargetDays}
              ageInput={ageInput}
              onChangeAgeInput={setAgeInput}
              focusArea={focusArea}
              onChangeFocusArea={setFocusArea}
              injuryConstraint={injuryConstraint}
              onChangeInjuryConstraint={setInjuryConstraint}
              extraNotes={extraNotes}
              onChangeExtraNotes={setExtraNotes}
              useHistoryContext={useHistoryContext}
              onChangeUseHistoryContext={setUseHistoryContext}
              historyStats={historyStats}
              isLoading={isLoading}
              isLimitReached={isLimitReached}
              quota={quota}
              errorMsg={errorMsg}
              onGenerate={handleGenerate}
            />

            {generatedPlan && (
              <AiGeneratedPlanCard
                plan={generatedPlan}
                isSaving={isSaving}
                savedSuccess={savedSuccess}
                copiedPlan={copiedPlan}
                onSaveToDrafts={handleSaveToDrafts}
                onCopyPlan={handleCopyPlan}
                onSendToShare={handleSendToShare}
                onUpdatePlan={updateGeneratedPlan}
                onApplyOverload={applyOverloadToGeneratedPlan}
              />
            )}
          </>
        ) : (
          <AiFormCoachTab
            equipmentOrExercise={coachEquipment}
            onChangeEquipment={setCoachEquipment}
            question={coachQuestion}
            onChangeQuestion={setCoachQuestion}
            level={coachLevel}
            onChangeLevel={setCoachLevel}
            injuryNote={coachInjuryNote}
            onChangeInjuryNote={setCoachInjuryNote}
            isLoading={coachLoading}
            isLimitReached={isLimitReached}
            quota={quota}
            errorMsg={coachError}
            answer={coachAnswer}
            onAsk={handleAskFormCoach}
          />
        )}
      </div>
    </div>
  );
}
