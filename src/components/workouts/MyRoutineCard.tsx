import React from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Pencil,
  Play,
  Send,
  Share2,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RoutineStatus, SharedRoutineDoc } from '../../types/fitness';

export const ROUTINE_STATUS_BADGE_CONFIG: Record<
  RoutineStatus,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  taslak: {
    label: 'Taslak',
    badgeClass: 'bg-slate-500/15 text-slate-300 border border-slate-500/35',
    dotClass: 'bg-slate-400',
  },
  'onay bekliyor': {
    label: 'Onay bekliyor',
    badgeClass: 'bg-amber-500/15 text-amber-300 border border-amber-500/35',
    dotClass: 'bg-amber-400',
  },
  yayında: {
    label: 'Yayında',
    badgeClass: 'bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/40',
    dotClass: 'bg-[#00ff66]',
  },
  reddedildi: {
    label: 'Reddedildi',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/35',
    dotClass: 'bg-red-400',
  },
};

const ROUTINE_STATUS_KEY_MAP: Record<RoutineStatus, string> = {
  taslak: 'workouts.statusDraft',
  'onay bekliyor': 'workouts.statusPending',
  yayında: 'workouts.statusPublished',
  reddedildi: 'workouts.statusRejected',
};

interface MyRoutineCardProps {
  routine: SharedRoutineDoc;
  isBusy: boolean;
  onEdit: (routine: SharedRoutineDoc) => void;
  onRequestDelete: (routine: SharedRoutineDoc) => void;
  onStatusChange: (
    routine: SharedRoutineDoc,
    newStatus: 'taslak' | 'onay bekliyor'
  ) => void;
  onLogCompleted: (routine: SharedRoutineDoc) => void;
  onOpenSummary: (routine: SharedRoutineDoc) => void;
  onStartFocusMode?: (routine: SharedRoutineDoc) => void;
  onAdvanceNextWeek?: (routine: SharedRoutineDoc) => void;
}

export default function MyRoutineCard({
  routine,
  isBusy,
  onEdit,
  onRequestDelete,
  onStatusChange,
  onLogCompleted,
  onOpenSummary,
  onStartFocusMode,
  onAdvanceNextWeek,
}: MyRoutineCardProps) {
  const { t } = useTranslation();
  const badge =
    ROUTINE_STATUS_BADGE_CONFIG[routine.status] ||
    ROUTINE_STATUS_BADGE_CONFIG.taslak;
  const badgeLabel = t(
    ROUTINE_STATUS_KEY_MAP[routine.status] || 'workouts.statusDraft',
    { defaultValue: badge.label }
  );

  return (
    <article className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#94a3b8]">
            <span className="text-[#00ff66] font-semibold">
              {t(`common.categories.${routine.category}`, {
                defaultValue: routine.category,
              })}
            </span>
            {routine.weekNumber && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#38bdf8] font-semibold tabular-nums">
                  {t('workouts.card.weekBadge', { week: routine.weekNumber })}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#94a3b8]" />
              {routine.durationMin} {t('common.minShort')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#94a3b8]" />
              {t('workouts.card.weeklyTarget', { count: routine.targetDays })}
            </span>
          </div>

          <h2 className="text-xl font-bold text-[#e2e8f0]">{routine.title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold ${badge.badgeClass}`}
          >
            <span className={`w-2 h-2 rounded-full ${badge.dotClass}`} />
            <span>{badgeLabel}</span>
          </span>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onEdit(routine)}
            className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{t('common.edit')}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRequestDelete(routine)}
            className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#94a3b8] hover:text-red-400 hover:border-red-500/40 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('common.delete')}</span>
          </button>
        </div>
      </div>

      {routine.status === 'reddedildi' && (
        <div
          className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-red-400">
              {t('workouts.card.rejectionPrefix')}{' '}
            </span>
            <span>
              {routine.rejectionReason?.trim() ||
                t('workouts.card.defaultRejectionReason')}
            </span>
          </div>
        </div>
      )}

      <div>
        <span className="block text-xs font-medium text-[#94a3b8] mb-2">
          {t('workouts.card.equipmentsTitle', {
            count: routine.equipments?.length || 0,
          })}
        </span>
        <div className="flex flex-wrap gap-2">
          {routine.equipments?.map((eq, i) => (
            <span
              key={i}
              className="px-3 py-1 rounded-md bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
            >
              {eq}
            </span>
          ))}
        </div>
      </div>

      <div>
        <span className="block text-xs font-medium text-[#94a3b8] mb-2">
          {t('workouts.card.stepsTitle', {
            count: routine.steps?.length || 0,
          })}
        </span>
        <ol className="space-y-1.5 text-sm text-[#e2e8f0]/90 list-decimal list-inside bg-[#121416] border border-white/[0.06] rounded-lg p-4">
          {routine.steps?.map((st, i) => (
            <li key={i} className="leading-relaxed">
              {st}
            </li>
          ))}
        </ol>
      </div>

      <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(routine.status === 'taslak' || routine.status === 'reddedildi') && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onStatusChange(routine, 'onay bekliyor')}
              className="px-3.5 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {routine.status === 'reddedildi'
                  ? t('workouts.card.resubmitReview')
                  : t('workouts.card.submitReview')}
              </span>
            </button>
          )}

          {routine.status === 'onay bekliyor' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onStatusChange(routine, 'taslak')}
              className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-[#e2e8f0] text-xs font-semibold hover:border-[#00ff66] transition-colors cursor-pointer disabled:opacity-50"
            >
              {t('workouts.card.pullToDraft')}
            </button>
          )}

          {onStartFocusMode && (
            <button
              type="button"
              onClick={() => onStartFocusMode(routine)}
              className="px-3.5 py-1.5 rounded-lg bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#38bdf8] text-xs font-semibold hover:bg-[#38bdf8] hover:text-[#121416] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{t('workouts.card.focusModeBtn')}</span>
            </button>
          )}

          {onAdvanceNextWeek && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onAdvanceNextWeek(routine)}
              className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-[#e2e8f0] text-xs font-semibold hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              title={t('workouts.card.advanceNextWeekTitle')}
            >
              <TrendingUp className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('workouts.card.advanceNextWeekBtn')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onLogCompleted(routine)}
            className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-[#e2e8f0] text-xs font-semibold hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('workouts.card.logCompletedBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSummary(routine)}
            className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-[#e2e8f0] text-xs font-semibold hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('workouts.card.summaryCardBtn')}</span>
          </button>
        </div>

        <span className="text-xs text-[#94a3b8]">
          {routine.status === 'yayında'
            ? t('workouts.card.footerPublished')
            : routine.status === 'onay bekliyor'
            ? t('workouts.card.footerPending')
            : routine.status === 'reddedildi'
            ? t('workouts.card.footerRejected')
            : t('workouts.card.footerDraft')}
        </span>
      </div>
    </article>
  );
}
