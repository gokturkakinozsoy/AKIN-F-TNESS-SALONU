import React, { useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  MessageSquare,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  SupportedTimezone,
  TrainerFeedbackDoc,
  TrainingAppointmentDoc,
  TrainingAppointmentStatus,
} from '../../../types/fitness';
import { formatTurkishDate } from '../../../utils/membershipHelpers';
import { SUPPORTED_TIMEZONES } from '../../../services/appointmentCalendarService';
import {
  buildTrainingAppointmentIcs,
  downloadIcsFile,
  sanitizeIcsFilename,
} from '../../../utils/icsCalendar';
import { notifyToast } from '../../../utils/toast';

const APPOINTMENT_STATUS_LABELS: Record<
  TrainingAppointmentStatus,
  { label: string; className: string }
> = {
  beklemede: {
    label: 'Onay Bekliyor',
    className: 'text-amber-300',
  },
  onaylandı: {
    label: 'Onaylandı',
    className: 'text-[#00ff66]',
  },
  tamamlandı: {
    label: 'Tamamlandı',
    className: 'text-[#94a3b8]',
  },
  'iptal edildi': {
    label: 'İptal Edildi',
    className: 'text-red-400',
  },
};

interface CoachingFeedbackAndAppointmentsProps {
  feedbacks: TrainerFeedbackDoc[];
  appointments: TrainingAppointmentDoc[];
  unreadFeedbackCount: number;
  busyKey: string | null;
  locale: 'tr-TR' | 'en-US';
  onMarkFeedbackRead: (feedbackId: string) => Promise<void>;
  onCancelAppointment: (
    appointmentId: string,
    cancelReason?: string
  ) => Promise<void>;
  onRescheduleAppointment?: (
    appointmentId: string,
    next: {
      appointmentDate: string;
      appointmentTime: string;
      timezone: SupportedTimezone;
    }
  ) => Promise<boolean>;
}

export default function CoachingFeedbackAndAppointments({
  feedbacks,
  appointments,
  unreadFeedbackCount,
  busyKey,
  locale,
  onMarkFeedbackRead,
  onCancelAppointment,
  onRescheduleAppointment,
}: CoachingFeedbackAndAppointmentsProps) {
  const { t } = useTranslation();
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleTz, setRescheduleTz] =
    useState<SupportedTimezone>('Europe/Istanbul');
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  if (feedbacks.length === 0 && appointments.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#e2e8f0] inline-flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#00ff66]" />
            <span>{t('workouts.coaching.feedbackTitle')}</span>
          </h3>
          {unreadFeedbackCount > 0 && (
            <span className="text-[11px] font-semibold text-[#00ff66] tabular-nums">
              {t('workouts.coaching.newFeedbackCount', {
                count: unreadFeedbackCount,
              })}
            </span>
          )}
        </div>

        {feedbacks.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('workouts.coaching.emptyFeedback')}
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {feedbacks.map((fb) => (
              <div
                key={fb.id}
                className={`p-3.5 rounded-lg bg-[#121416] border space-y-2 ${
                  fb.memberRead ? 'border-white/[0.08]' : 'border-[#00ff66]/45'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5 text-[#94a3b8]">
                    <span className="text-[#00ff66] font-semibold">
                      {t(`trainer.feedback.topics.${fb.topic}`, {
                        defaultValue: fb.topic,
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#e2e8f0] font-medium">
                      {t(`trainer.feedback.ratings.${fb.rating}`, {
                        defaultValue: fb.rating,
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatTurkishDate(fb.relatedDate, locale)}
                    </span>
                  </div>

                  {!fb.memberRead ? (
                    <button
                      type="button"
                      disabled={busyKey === fb.id}
                      onClick={() => onMarkFeedbackRead(fb.id)}
                      className="px-2.5 py-1 rounded bg-[#00ff66]/15 border border-[#00ff66]/35 text-[11px] font-semibold text-[#00ff66] hover:bg-[#00ff66] hover:text-[#121416] transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3 h-3" />
                      <span>{t('workouts.coaching.markReadBtn')}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#94a3b8] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-[#00ff66]" />
                      {t('workouts.coaching.readLabel')}
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#e2e8f0] leading-relaxed">
                  {fb.message}
                </p>
                <p className="text-[11px] text-[#94a3b8]">
                  {t('workouts.coaching.trainerPrefix', {
                    name: fb.trainerName,
                  })}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#e2e8f0] inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#00ff66]" />
            <span>{t('workouts.coaching.appointmentsTitle')}</span>
          </h3>
          <span className="text-xs text-[#94a3b8] tabular-nums">
            {t('workouts.coaching.sessionsCount', {
              count: appointments.length,
            })}
          </span>
        </div>

        {appointments.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('workouts.coaching.emptyAppointments')}
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {appointments.map((apt) => {
              const statusCfg =
                APPOINTMENT_STATUS_LABELS[apt.status] ||
                APPOINTMENT_STATUS_LABELS.beklemede;
              const canCancel =
                apt.status === 'beklemede' || apt.status === 'onaylandı';

              return (
                <div
                  key={apt.id}
                  className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94a3b8] tabular-nums">
                        <span className={`font-semibold ${statusCfg.className}`}>
                          {t(`workouts.coaching.status.${apt.status}`, {
                            defaultValue: statusCfg.label,
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatTurkishDate(apt.appointmentDate, locale)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#00ff66]" />
                          {apt.appointmentTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {apt.durationMin} {t('common.minShort')}
                        </span>
                        {apt.timezone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{apt.timezone}</span>
                          </>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#e2e8f0]">
                        {apt.focusArea}
                      </p>
                      <p className="text-[11px] text-[#94a3b8]">
                        {t('workouts.coaching.trainerPrefix', {
                          name: apt.trainerName,
                        })}
                        {apt.notes
                          ? t('workouts.coaching.noteInline', {
                              note: apt.notes,
                            })
                          : ''}
                      </p>
                      {apt.rescheduledFrom && (
                        <p className="text-[11px] text-amber-300">
                          {t('workouts.coaching.prevDatePrefix', {
                            date: apt.rescheduledFrom,
                          })}
                        </p>
                      )}
                      {apt.cancelReason && (
                        <p className="text-[11px] text-red-300">
                          {t('workouts.coaching.cancelReasonPrefix', {
                            reason: apt.cancelReason,
                          })}
                        </p>
                      )}
                    </div>

                    {(canCancel || apt.status === 'onaylandı') && (
                      <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
                        {apt.status === 'onaylandı' && (
                          <button
                            type="button"
                            onClick={() => {
                              const ics = buildTrainingAppointmentIcs(apt);
                              if (!ics) return;
                              downloadIcsFile(
                                sanitizeIcsFilename(
                                  `akin-fitness-1v1-${apt.appointmentDate}`
                                ),
                                ics
                              );
                              notifyToast.success(t('calendar.icsDownloaded'));
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1a1d20] border border-cyan-400/35 text-[11px] font-semibold text-cyan-300 hover:border-cyan-300 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>{t('calendar.addToCalendarBtn')}</span>
                          </button>
                        )}
                        {canCancel && onRescheduleAppointment && (
                          <button
                            type="button"
                            disabled={busyKey === apt.id}
                            onClick={() => {
                              setCancelId(null);
                              if (rescheduleId === apt.id) {
                                setRescheduleId(null);
                              } else {
                                setRescheduleId(apt.id);
                                setRescheduleDate(apt.appointmentDate);
                                setRescheduleTime(apt.appointmentTime);
                                setRescheduleTz(
                                  (apt.timezone as SupportedTimezone) ||
                                    'Europe/Istanbul'
                                );
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[11px] font-semibold text-[#e2e8f0] hover:border-[#00ff66] cursor-pointer disabled:opacity-50"
                          >
                            {t('workouts.coaching.rescheduleBtn')}
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            disabled={busyKey === apt.id}
                            onClick={() => {
                              setRescheduleId(null);
                              if (cancelId === apt.id) {
                                setCancelId(null);
                              } else {
                                setCancelId(apt.id);
                                setCancelReason('');
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[11px] font-semibold text-[#94a3b8] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {t('workouts.coaching.cancelBtn')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {rescheduleId === apt.id && onRescheduleAppointment && (
                    <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-end gap-2">
                      <input
                        type="date"
                        value={rescheduleDate}
                        onChange={(e) => setRescheduleDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] tabular-nums"
                      />
                      <input
                        type="time"
                        value={rescheduleTime}
                        onChange={(e) => setRescheduleTime(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] tabular-nums"
                      />
                      <select
                        value={rescheduleTz}
                        onChange={(e) =>
                          setRescheduleTz(e.target.value as SupportedTimezone)
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0]"
                      >
                        {SUPPORTED_TIMEZONES.map((tz) => (
                          <option key={tz.id} value={tz.id}>
                            {tz.shortLabel}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyKey === apt.id}
                        onClick={async () => {
                          const ok = await onRescheduleAppointment(apt.id, {
                            appointmentDate: rescheduleDate,
                            appointmentTime: rescheduleTime,
                            timezone: rescheduleTz,
                          });
                          if (ok) setRescheduleId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold cursor-pointer"
                      >
                        {t('workouts.coaching.confirmRescheduleBtn')}
                      </button>
                    </div>
                  )}

                  {cancelId === apt.id && (
                    <div className="pt-2.5 border-t border-white/[0.06] flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={240}
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder={t(
                          'workouts.coaching.cancelReasonPlaceholder'
                        )}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0]"
                      />
                      <button
                        type="button"
                        disabled={busyKey === apt.id}
                        onClick={async () => {
                          await onCancelAppointment(apt.id, cancelReason);
                          setCancelId(null);
                          setCancelReason('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/30 cursor-pointer shrink-0"
                      >
                        {t('workouts.coaching.confirmCancelBtn')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
