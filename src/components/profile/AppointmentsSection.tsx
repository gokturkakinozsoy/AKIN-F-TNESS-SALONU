import React, { useState } from 'react';
import { Calendar, CalendarClock, CalendarPlus, Trash2, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GOAL_LABELS } from '../../data/equipment';
import type { AppointmentDoc, SupportedTimezone } from '../../types/fitness';
import { EmptyStateCard, LoadingSkeleton } from '../common/StateFeedback';
import AppointmentCalendarPicker from '../appointments/AppointmentCalendarPicker';
import { getTurkeyDateStr } from '../../utils/membershipHelpers';
import {
  buildGymAppointmentIcs,
  downloadIcsFile,
  sanitizeIcsFilename,
} from '../../utils/icsCalendar';
import { notifyToast } from '../../utils/toast';

interface AppointmentsSectionProps {
  appointments: AppointmentDoc[];
  loading: boolean;
  onGoHome: () => void;
  onCancelAppointment: (
    aptOrId: string | AppointmentDoc,
    cancelReason?: string
  ) => void | Promise<void>;
  onRescheduleAppointment?: (
    apt: AppointmentDoc,
    next: {
      appointmentDate: string;
      appointmentSlot: string;
      timezone: SupportedTimezone;
    }
  ) => Promise<boolean>;
}

export default function AppointmentsSection({
  appointments,
  loading,
  onGoHome,
  onCancelAppointment,
  onRescheduleAppointment,
}: AppointmentsSectionProps) {
  const { t } = useTranslation();
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(getTurkeyDateStr());
  const [rescheduleSlot, setRescheduleSlot] = useState('18:00');
  const [rescheduleTz, setRescheduleTz] =
    useState<SupportedTimezone>('Europe/Istanbul');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  return (
    <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h2 className="text-lg font-semibold text-[#e2e8f0]">
          {t('profile.appointmentsTitle')}
        </h2>
        <Calendar className="w-4 h-4 text-[#00ff66]" />
      </div>
      <p className="text-xs text-[#94a3b8] mb-5">
        {t('profile.appointmentsSubtitle')}
      </p>

      {actionError && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300"
        >
          {actionError}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton
          variant="rows"
          count={2}
          label={t('profile.loadingAppointments')}
        />
      ) : appointments.length === 0 ? (
        <EmptyStateCard
          compact
          icon={Calendar}
          title={t('profile.emptyAppointmentsTitle')}
          description={t('profile.emptyAppointmentsDesc')}
          actionLabel={t('profile.createAppointmentHomeBtn')}
          onAction={onGoHome}
        />
      ) : (
        <div className="space-y-3.5">
          {appointments.map((apt) => {
            const canModify =
              apt.status === 'onay bekliyor' || apt.status === 'yayında';
            const isRescheduling = reschedulingId === apt.id;
            const isCancelling = cancellingId === apt.id;
            const isBusy = busyId === apt.id;

            return (
              <div
                key={apt.id}
                className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          apt.status === 'yayında'
                            ? 'text-[#00ff66]'
                            : apt.status === 'iptal edildi' ||
                              apt.status === 'reddedildi'
                            ? 'text-red-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {apt.status}
                      </span>
                      <span className="text-[#94a3b8]">·</span>
                      <span className="text-[#e2e8f0] tabular-nums">
                        {apt.preferredTime}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#e2e8f0]">
                      {GOAL_LABELS[apt.goal] || apt.goal} ({apt.level})
                    </h3>
                    <p className="text-xs text-[#94a3b8] tabular-nums">
                      {apt.fullName} · {apt.phone}
                    </p>
                    {apt.rescheduledFrom && (
                      <p className="text-[11px] text-sky-300">
                        {t('profile.previousAppointmentPrefix', {
                          prev: apt.rescheduledFrom,
                        })}
                      </p>
                    )}
                    {apt.cancelReason && (
                      <p className="text-[11px] text-red-300">
                        {t('profile.cancelNotePrefix', { note: apt.cancelReason })}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {apt.status === 'yayında' && apt.appointmentDate && apt.appointmentSlot && (
                      <button
                        type="button"
                        onClick={() => {
                          const ics = buildGymAppointmentIcs(apt);
                          if (!ics) return;
                          downloadIcsFile(
                            sanitizeIcsFilename(`akin-fitness-randevu-${apt.appointmentDate}`),
                            ics
                          );
                          notifyToast.success(t('calendar.icsDownloaded'));
                        }}
                        className="text-xs text-cyan-300 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>{t('calendar.addToCalendarBtn')}</span>
                      </button>
                    )}

                    {canModify && onRescheduleAppointment && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setActionError('');
                          setCancellingId(null);
                          if (isRescheduling) {
                            setReschedulingId(null);
                          } else {
                            setReschedulingId(apt.id);
                            setRescheduleDate(
                              apt.appointmentDate || getTurkeyDateStr()
                            );
                            setRescheduleSlot(apt.appointmentSlot || '18:00');
                            setRescheduleTz(
                              (apt.timezone as SupportedTimezone) ||
                                'Europe/Istanbul'
                            );
                          }
                        }}
                        className="text-xs text-[#00ff66] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>{t('profile.rescheduleBtn')}</span>
                      </button>
                    )}

                    {canModify && apt.appointmentDate ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setActionError('');
                          setReschedulingId(null);
                          setCancellingId(isCancelling ? null : apt.id);
                          setCancelReason('');
                        }}
                        className="text-xs text-[#94a3b8] hover:text-amber-400 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t('profile.cancelAptBtn')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onCancelAppointment(apt)}
                        className="text-xs text-[#94a3b8] hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer"
                        title={t('profile.deleteAptTitle')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('common.delete')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {isCancelling && (
                  <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                    <input
                      type="text"
                      maxLength={240}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder={t('profile.cancelReasonPlaceholder')}
                      className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setCancellingId(null)}
                        className="px-3 py-1.5 text-xs text-[#94a3b8] cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(apt.id);
                          try {
                            await onCancelAppointment(apt, cancelReason);
                            setCancellingId(null);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-red-500/20 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/30 cursor-pointer"
                      >
                        {t('profile.confirmCancelBtn')}
                      </button>
                    </div>
                  </div>
                )}

                {isRescheduling && onRescheduleAppointment && (
                  <div className="pt-3 border-t border-white/[0.08] space-y-3">
                    <AppointmentCalendarPicker
                      slotType="tour"
                      compact
                      selectedDate={rescheduleDate}
                      selectedTime={rescheduleSlot}
                      timezone={rescheduleTz}
                      onChangeDate={setRescheduleDate}
                      onChangeTime={setRescheduleSlot}
                      onChangeTimezone={setRescheduleTz}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReschedulingId(null)}
                        className="px-3 py-1.5 text-xs text-[#94a3b8] cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(apt.id);
                          setActionError('');
                          try {
                            const ok = await onRescheduleAppointment(apt, {
                              appointmentDate: rescheduleDate,
                              appointmentSlot: rescheduleSlot,
                              timezone: rescheduleTz,
                            });
                            if (ok) setReschedulingId(null);
                          } catch (err) {
                            setActionError(
                              err instanceof Error
                                ? err.message
                                : t('profile.rescheduleError')
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-4 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] cursor-pointer"
                      >
                        {isBusy ? t('common.saving') : t('profile.saveNewDateBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

