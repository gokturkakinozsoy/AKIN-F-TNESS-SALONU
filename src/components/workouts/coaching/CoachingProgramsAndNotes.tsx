import React from 'react';
import { CheckCircle2, Dumbbell, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  TrainerProgramDoc,
  TrainerProgressNoteDoc,
} from '../../../types/fitness';
import { formatTurkishDate } from '../../../utils/membershipHelpers';

interface CoachingProgramsAndNotesProps {
  programs: TrainerProgramDoc[];
  progressNotes: TrainerProgressNoteDoc[];
  locale: 'tr-TR' | 'en-US';
  onLogTrainerProgram: (program: TrainerProgramDoc) => void;
}

export default function CoachingProgramsAndNotes({
  programs,
  progressNotes,
  locale,
  onLogTrainerProgram,
}: CoachingProgramsAndNotesProps) {
  const { t } = useTranslation();

  return (
    <>
      {programs.length > 0 && (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#e2e8f0] inline-flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[#00ff66]" />
                <span>{t('workouts.coaching.programsTitle')}</span>
              </h3>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                {t('workouts.coaching.programsSubtitle')}
              </p>
            </div>
            <span className="text-xs text-[#94a3b8] tabular-nums">
              {t('workouts.coaching.programsCount', { count: programs.length })}
            </span>
          </div>

          <div className="space-y-3">
            {programs.map((prog) => (
              <div
                key={prog.id}
                className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                      <span className="text-[#00ff66] font-semibold">
                        {t(`common.categories.${prog.category}`, {
                          defaultValue: prog.category,
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t(`common.levels.${prog.level}`, {
                          defaultValue: prog.level,
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {prog.durationMin} {t('common.minShort')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t('workouts.card.weeklyTarget', {
                          count: prog.weeklyDays,
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          prog.status === 'aktif'
                            ? 'text-[#00ff66] font-semibold'
                            : 'text-[#94a3b8]'
                        }
                      >
                        {prog.status === 'aktif'
                          ? t('workouts.coaching.activeProgram')
                          : t('workouts.coaching.completedProgram')}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-[#e2e8f0] mt-1">
                      {prog.title}
                    </h4>
                    <p className="text-[11px] text-[#94a3b8] mt-0.5">
                      {t('workouts.coaching.createdBy', {
                        name: prog.trainerName,
                      })}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLogTrainerProgram(prog)}
                    className="px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer self-start shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('workouts.card.logCompletedBtn')}</span>
                  </button>
                </div>

                {prog.equipments && prog.equipments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {prog.equipments.map((eq, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded bg-[#1a1d20] border border-white/[0.08] text-[11px] text-[#cbd5e1]"
                      >
                        {eq}
                      </span>
                    ))}
                  </div>
                )}

                {prog.exercises && prog.exercises.length > 0 && (
                  <ol className="space-y-1 text-xs text-[#e2e8f0]/90 list-decimal list-inside bg-[#1a1d20]/60 border border-white/[0.06] rounded-lg p-3">
                    {prog.exercises.map((step, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                )}

                {prog.trainerNotes && (
                  <p className="text-xs text-[#94a3b8] italic">
                    {t('workouts.coaching.trainerNotePrefix', {
                      note: prog.trainerNotes,
                    })}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {progressNotes.length > 0 && (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#e2e8f0] inline-flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#00ff66]" />
              <span>{t('workouts.coaching.progressNotesTitle')}</span>
            </h3>
            <span className="text-xs text-[#94a3b8] tabular-nums">
              {t('workouts.coaching.notesCount', {
                count: progressNotes.length,
              })}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {progressNotes.map((note) => (
              <div
                key={note.id}
                className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
                  <span className="tabular-nums">
                    {formatTurkishDate(note.noteDate, locale)}
                  </span>
                  {typeof note.weightKgSnapshot === 'number' && (
                    <span className="font-semibold text-sky-300 tabular-nums">
                      {t('workouts.coaching.weightSnapshot', {
                        weight: note.weightKgSnapshot,
                      })}
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-bold text-[#e2e8f0]">
                  {note.milestoneTitle}
                </h4>
                <p className="text-xs text-[#cbd5e1] leading-relaxed">
                  {note.observation}
                </p>
                {note.nextTarget && (
                  <p className="text-[11px] text-[#00ff66]">
                    {t('workouts.coaching.nextTargetPrefix', {
                      target: note.nextTarget,
                    })}
                  </p>
                )}
                <p className="text-[11px] text-[#94a3b8]">
                  {t('workouts.coaching.trainerPrefix', {
                    name: note.trainerName,
                  })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
