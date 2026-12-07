import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Dumbbell,
  Layers,
  Pencil,
  RefreshCw,
  Send,
  TrendingUp,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GeneratedWorkoutPlan } from '../../types/fitness';

interface AiGeneratedPlanCardProps {
  plan: GeneratedWorkoutPlan;
  isSaving: boolean;
  savedSuccess: boolean;
  copiedPlan: boolean;
  onSaveToDrafts: () => void;
  onCopyPlan: () => void;
  onSendToShare: () => void;
  onUpdatePlan?: (updated: GeneratedWorkoutPlan) => void;
  onApplyOverload?: () => void;
}

export default function AiGeneratedPlanCard({
  plan,
  isSaving,
  savedSuccess,
  copiedPlan,
  onSaveToDrafts,
  onCopyPlan,
  onSendToShare,
  onUpdatePlan,
  onApplyOverload,
}: AiGeneratedPlanCardProps) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(plan.title);
  const [draftDuration, setDraftDuration] = useState(String(plan.durationMin));
  const [draftDays, setDraftDays] = useState(String(plan.targetDays));
  const [draftEquipments, setDraftEquipments] = useState(
    (plan.equipments || []).join('\n')
  );
  const [draftSteps, setDraftSteps] = useState((plan.steps || []).join('\n'));
  const [editError, setEditError] = useState('');

  useEffect(() => {
    setDraftTitle(plan.title);
    setDraftDuration(String(plan.durationMin));
    setDraftDays(String(plan.targetDays));
    setDraftEquipments((plan.equipments || []).join('\n'));
    setDraftSteps((plan.steps || []).join('\n'));
    setIsEditing(false);
    setEditError('');
  }, [plan]);

  const handleSaveInlineEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdatePlan) return;
    setEditError('');

    const cleanTitle = draftTitle.trim().slice(0, 120);
    if (cleanTitle.length < 3) {
      setEditError(t('aiModal.planTitleMinErr'));
      return;
    }

    const parsedDuration = Math.round(Number(draftDuration));
    if (!Number.isFinite(parsedDuration) || parsedDuration < 15 || parsedDuration > 180) {
      setEditError(t('aiModal.planDurationRangeErr'));
      return;
    }

    const parsedDays = Math.round(Number(draftDays));
    if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 7) {
      setEditError(t('aiModal.planDaysRangeErr'));
      return;
    }

    const eqList = draftEquipments
      .split('\n')
      .map((item) => item.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20);
    if (eqList.length < 2) {
      setEditError(t('aiModal.planEquipmentMinErr'));
      return;
    }

    const stepList = draftSteps
      .split('\n')
      .map((item) => item.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 25);
    if (stepList.length < 2) {
      setEditError(t('aiModal.planStepsMinErr'));
      return;
    }

    onUpdatePlan({
      ...plan,
      title: cleanTitle,
      durationMin: parsedDuration,
      targetDays: parsedDays,
      equipments: eqList,
      steps: stepList,
    });
    setIsEditing(false);
  };

  return (
    <div className="mt-6 pt-6 border-t border-white/[0.08] space-y-5 animate-in fade-in duration-300">
      <div className="p-5 rounded-xl bg-[#121416] border border-[#00ff66]/30">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider">
            {plan.category} · {plan.level}
          </span>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#94a3b8]">
            <span className="flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('aiModal.minutes', { count: plan.durationMin })}</span>
            </span>
            <span className="flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('aiModal.weeklyDaysBadge', { count: plan.targetDays })}</span>
            </span>
          </div>
        </div>

        {(onApplyOverload || onUpdatePlan) && (
          <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-white/[0.06]">
            {onApplyOverload && (
              <button
                type="button"
                onClick={onApplyOverload}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ff66]/10 border border-[#00ff66]/35 text-[#00ff66] hover:bg-[#00ff66]/20 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{t('aiModal.overloadBtn')}</span>
              </button>
            )}
            {onUpdatePlan && (
              <button
                type="button"
                onClick={() => setIsEditing((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.05] border border-white/10 text-[#e2e8f0] hover:border-[#00ff66]/40 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5 text-[#94a3b8]" />
                <span>{isEditing ? t('aiModal.closeEditBtn') : t('aiModal.editPlanBtn')}</span>
              </button>
            )}
          </div>
        )}

        {isEditing ? (
          <form onSubmit={handleSaveInlineEdit} className="space-y-3.5 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-1">
                  {t('aiModal.editTitleLabel')}
                </label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  maxLength={120}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/10 text-xs sm:text-sm text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-1">
                  {t('aiModal.editDurationLabel')}
                </label>
                <input
                  type="number"
                  min={15}
                  max={180}
                  value={draftDuration}
                  onChange={(e) => setDraftDuration(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/10 text-xs sm:text-sm text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-1">
                  {t('aiModal.editWeeklyDaysLabel')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={draftDays}
                  onChange={(e) => setDraftDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/10 text-xs sm:text-sm text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-1">
                {t('aiModal.editEquipmentsLabel')}
              </label>
              <textarea
                rows={3}
                value={draftEquipments}
                onChange={(e) => setDraftEquipments(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/10 text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-1">
                {t('aiModal.editStepsLabel')}
              </label>
              <textarea
                rows={4}
                value={draftSteps}
                onChange={(e) => setDraftSteps(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/10 text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
              />
            </div>

            {editError && (
              <p className="text-xs text-red-400">{editError}</p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/[0.06] text-[#cbd5e1] hover:bg-white/[0.1] cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00ff66] text-[#121416] hover:bg-[#10b981] cursor-pointer"
              >
                {t('aiModal.applyChangesBtn')}
              </button>
            </div>
          </form>
        ) : (
          <>
            <h4 className="font-display text-2xl font-bold text-[#e2e8f0] mb-2">
              {plan.title}
            </h4>
            <p className="text-sm text-[#94a3b8] leading-relaxed mb-4">
              {plan.description}
            </p>

            <div className="mb-4">
              <p className="text-xs font-semibold text-[#94a3b8] mb-2 uppercase tracking-wider">
                {t('aiModal.stationsToUse', { count: plan.equipments.length })}
              </p>
              <div className="flex flex-wrap gap-2">
                {plan.equipments.map((eq, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 text-xs rounded-lg bg-white/[0.06] border border-white/10 text-[#e2e8f0] flex items-center gap-1.5"
                  >
                    <Dumbbell className="w-3 h-3 text-[#00ff66]" />
                    <span>{eq}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-3 mb-4">
              <p className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider">
                {t('aiModal.orderedStages')}
              </p>
              {plan.exercises?.map((ex, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg bg-[#1a1d20] border border-white/[0.06] text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold text-[#e2e8f0]">
                    <span className="flex items-center gap-2">
                      <span className="text-[#00ff66] font-bold tabular-nums">
                        0{idx + 1}.
                      </span>
                      <span>{ex.name}</span>
                    </span>
                    <span className="text-[#00ff66] text-xs bg-[#00ff66]/10 px-2 py-0.5 rounded shrink-0">
                      {ex.sets}
                    </span>
                  </div>
                  <p className="text-[#94a3b8]">
                    <strong className="text-[#cbd5e1]">{t('aiModal.howToLabel')}</strong> {ex.howTo}
                  </p>
                  <p className="text-[#10b981]">
                    <strong>{t('aiModal.safetyFormLabel')}</strong> {ex.safetyTip}
                  </p>
                </div>
              ))}

              {plan.steps && plan.steps.length > 0 && (
                <div className="pt-2">
                  <p className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-1.5">
                    {t('aiModal.executionSummaryLabel')}
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-[#cbd5e1]">
                    {plan.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#94a3b8] pt-3 border-t border-white/[0.06]">
          <div className="p-2.5 rounded bg-white/[0.03]">
            <strong className="text-[#00ff66] block mb-1">{t('aiModal.warmupLabel')}</strong>
            {plan.warmupTip}
          </div>
          <div className="p-2.5 rounded bg-white/[0.03]">
            <strong className="text-[#00ff66] block mb-1">{t('aiModal.cooldownLabel')}</strong>
            {plan.cooldownTip}
          </div>
        </div>

        <p className="mt-3 pt-3 border-t border-white/[0.06] text-[11px] text-amber-300/90 leading-relaxed">
          {plan.disclaimer || t('aiModal.defaultDisclaimer')}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
        <button
          type="button"
          disabled={isSaving || savedSuccess}
          onClick={onSaveToDrafts}
          className="w-full sm:w-auto flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-[#1a1d20] border border-[#00ff66]/40 text-[#00ff66] hover:bg-[#00ff66]/10 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {savedSuccess ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-[#00ff66]" />
              <span>{t('aiModal.savedToDrafts')}</span>
            </>
          ) : isSaving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>{t('common.saving')}</span>
            </>
          ) : (
            <>
              <Layers className="w-4 h-4" />
              <span>{t('aiModal.saveToDrafts')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onCopyPlan}
          className="w-full sm:w-auto py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-white/[0.06] border border-white/10 text-[#e2e8f0] hover:bg-white/[0.1] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          title={t('aiModal.copyPlanTitle')}
        >
          {copiedPlan ? (
            <>
              <Check className="w-4 h-4 text-[#00ff66]" />
              <span className="text-[#00ff66]">{t('aiModal.planCopied')}</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-[#94a3b8]" />
              <span>{t('aiModal.copyPlan')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onSendToShare}
          className="w-full sm:w-auto py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>{t('aiModal.sendToShare')}</span>
        </button>
      </div>
    </div>
  );
}
