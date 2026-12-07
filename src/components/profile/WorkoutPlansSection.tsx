import React from 'react';
import { FileText, PlusCircle, Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GOAL_LABELS, STATUS_DESCRIPTIONS } from '../../data/equipment';
import type { ContentStatus, WorkoutPlanDoc } from '../../types/fitness';
import { EmptyStateCard, LoadingSkeleton } from '../common/StateFeedback';

interface WorkoutPlansSectionProps {
  workoutPlans: WorkoutPlanDoc[];
  loadingPlans: boolean;
  isCoachAdmin: boolean;
  planTitle: string;
  onChangePlanTitle: (value: string) => void;
  planEquipment: string;
  onChangePlanEquipment: (value: string) => void;
  planNotes: string;
  onChangePlanNotes: (value: string) => void;
  savingPlan: boolean;
  planMessage: string;
  onCreatePlan: (status: 'taslak' | 'onay bekliyor') => void;
  onUpdatePlanStatus: (plan: WorkoutPlanDoc, status: ContentStatus) => void;
  onDeletePlan: (planId: string) => void;
}

export default function WorkoutPlansSection({
  workoutPlans,
  loadingPlans,
  isCoachAdmin,
  planTitle,
  onChangePlanTitle,
  planEquipment,
  onChangePlanEquipment,
  planNotes,
  onChangePlanNotes,
  savingPlan,
  planMessage,
  onCreatePlan,
  onUpdatePlanStatus,
  onDeletePlan,
}: WorkoutPlansSectionProps) {
  const { t } = useTranslation();

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
      <div className="mb-6 border-b border-white/[0.08] pb-4">
        <p className="text-xs font-medium text-[#00ff66] mb-1">
          {t('profile.plansEyebrow')}
        </p>
        <h2 className="text-xl font-bold text-[#e2e8f0]">
          {t('profile.plansTitle')}
        </h2>
        <p className="text-xs text-[#94a3b8] mt-1">
          {t('profile.plansSubtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#121416] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#e2e8f0] flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-[#00ff66]" />
            <span>{t('profile.createPlanTitle')}</span>
          </h3>

          <div>
            <label
              htmlFor="plan-title"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('profile.planTitleLabel')}
            </label>
            <input
              id="plan-title"
              type="text"
              value={planTitle}
              onChange={(e) => onChangePlanTitle(e.target.value)}
              maxLength={120}
              placeholder={t('profile.planTitlePlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
            />
          </div>

          <div>
            <label
              htmlFor="plan-equipment"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('profile.planEquipmentLabel')}
            </label>
            <textarea
              id="plan-equipment"
              rows={3}
              value={planEquipment}
              onChange={(e) => onChangePlanEquipment(e.target.value)}
              maxLength={400}
              placeholder={t('profile.planEquipmentPlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
            />
          </div>

          <div>
            <label
              htmlFor="plan-notes"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('profile.planNotesLabel')}
            </label>
            <input
              id="plan-notes"
              type="text"
              value={planNotes}
              onChange={(e) => onChangePlanNotes(e.target.value)}
              maxLength={500}
              placeholder={t('profile.planNotesPlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
            />
          </div>

          {planMessage && (
            <p className="text-xs font-medium text-[#00ff66]">{planMessage}</p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={savingPlan}
              onClick={() => onCreatePlan('taslak')}
              className="px-4 py-2.5 bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{t('profile.saveDraftPlanBtn')}</span>
            </button>

            <button
              type="button"
              disabled={savingPlan}
              onClick={() => onCreatePlan('onay bekliyor')}
              className="px-4 py-2.5 bg-[#00ff66] text-[#121416] hover:bg-[#10b981] text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('profile.submitTrainerApprovalBtn')}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {loadingPlans ? (
            <LoadingSkeleton
              variant="rows"
              count={3}
              label={t('profile.loadingPlans')}
            />
          ) : workoutPlans.length === 0 ? (
            <EmptyStateCard
              compact
              icon={FileText}
              title={t('profile.emptyPlansTitle')}
              description={t('profile.emptyPlansDesc')}
            />
          ) : (
            workoutPlans.map((plan) => (
              <div
                key={plan.id}
                className="p-5 rounded-xl bg-[#121416] border border-white/[0.08] space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-[#00ff66]">
                      {t('profile.planStatusPrefix', {
                        status: plan.status,
                        goal: GOAL_LABELS[plan.goal],
                        level: plan.level,
                      })}
                    </div>
                    <h4 className="text-base font-semibold text-[#e2e8f0] mt-1">
                      {plan.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePlan(plan.id)}
                    className="text-xs text-[#94a3b8] hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('common.delete')}</span>
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-[#e2e8f0]/90 leading-relaxed">
                  {plan.equipmentSummary}
                </p>

                {plan.notes && (
                  <p className="text-xs text-[#94a3b8]">
                    {t('profile.planNotePrefix', { note: plan.notes })}
                  </p>
                )}

                <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#94a3b8]">
                    {STATUS_DESCRIPTIONS[plan.status]}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {plan.status === 'taslak' && (
                      <button
                        type="button"
                        onClick={() => onUpdatePlanStatus(plan, 'onay bekliyor')}
                        className="px-3 py-1.5 bg-[#00ff66] text-[#121416] text-xs font-semibold rounded-md hover:bg-[#10b981] transition-colors cursor-pointer"
                      >
                        {t('profile.sendToReviewBtn')}
                      </button>
                    )}

                    {plan.status === 'reddedildi' && (
                      <button
                        type="button"
                        onClick={() => onUpdatePlanStatus(plan, 'taslak')}
                        className="px-3 py-1.5 bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.12] text-xs font-semibold rounded-md hover:border-[#00ff66] transition-colors cursor-pointer"
                      >
                        {t('profile.pullToDraftBtn')}
                      </button>
                    )}

                    {isCoachAdmin && (
                      <>
                        {plan.status !== 'yayında' && (
                          <button
                            type="button"
                            onClick={() => onUpdatePlanStatus(plan, 'yayında')}
                            className="px-3 py-1.5 bg-emerald-500/20 text-[#00ff66] border border-[#00ff66]/40 text-xs font-semibold rounded-md hover:bg-emerald-500/30 transition-colors cursor-pointer"
                          >
                            {t('profile.publishTrainerBtn')}
                          </button>
                        )}
                        {plan.status !== 'reddedildi' && (
                          <button
                            type="button"
                            onClick={() => onUpdatePlanStatus(plan, 'reddedildi')}
                            className="px-3 py-1.5 bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-semibold rounded-md hover:bg-amber-500/25 transition-colors cursor-pointer"
                          >
                            {t('profile.rejectBtn')}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
