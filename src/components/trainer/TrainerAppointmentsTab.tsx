import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  SupportedTimezone,
  TrainerAssignmentDoc,
  TrainingAppointmentDoc,
  TrainingAppointmentStatus,
} from '../../types/fitness';
import { getTodayDateString } from '../../hooks/useWorkoutLogs';
import type { SaveTrainingAppointmentInput } from '../../hooks/useTrainerData';
import { formatTurkishDate } from '../../utils/membershipHelpers';
import { SUPPORTED_TIMEZONES } from '../../services/appointmentCalendarService';

interface TrainerAppointmentsTabProps {
  activeAssignments: TrainerAssignmentDoc[];
  selectedMemberId: string;
  appointments: TrainingAppointmentDoc[];
  loading: boolean;
  busyKey: string | null;
  actionError: string;
  onCreateAppointment: (
    input: SaveTrainingAppointmentInput
  ) => Promise<boolean>;
  onUpdateAppointment: (
    appointmentId: string,
    updates: {
      appointmentDate?: string;
      appointmentTime?: string;
      timezone?: SupportedTimezone;
      durationMin?: number;
      focusArea?: string;
      notes?: string;
      cancelReason?: string;
      rescheduledFrom?: string;
      status: TrainingAppointmentStatus;
    }
  ) => Promise<boolean>;
  onDeleteAppointment: (appointmentId: string) => Promise<void>;
}

const STATUS_FILTERS: Array<{
  id: 'ALL' | TrainingAppointmentStatus;
  labelKey: string;
}> = [
  { id: 'ALL', labelKey: 'trainer.appointments.filterAll' },
  { id: 'beklemede', labelKey: 'trainer.appointments.filterPending' },
  { id: 'onaylandı', labelKey: 'trainer.appointments.filterApproved' },
  { id: 'tamamlandı', labelKey: 'trainer.appointments.filterCompleted' },
  { id: 'iptal edildi', labelKey: 'trainer.appointments.filterCancelled' },
];

export default function TrainerAppointmentsTab({
  activeAssignments,
  selectedMemberId,
  appointments,
  loading,
  busyKey,
  actionError,
  onCreateAppointment,
  onUpdateAppointment,
  onDeleteAppointment,
}: TrainerAppointmentsTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';

  const [memberId, setMemberId] = useState<string>(selectedMemberId);
  const [appointmentDate, setAppointmentDate] = useState<string>(
    getTodayDateString()
  );
  const [appointmentTime, setAppointmentTime] = useState<string>('18:00');
  const [timezone, setTimezone] = useState<SupportedTimezone>('Europe/Istanbul');
  const [durationMin, setDurationMin] = useState<number>(60);
  const [focusArea, setFocusArea] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | TrainingAppointmentStatus
  >('ALL');
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleTz, setRescheduleTz] =
    useState<SupportedTimezone>('Europe/Istanbul');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (selectedMemberId) {
      setMemberId(selectedMemberId);
    }
  }, [selectedMemberId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    const targetMember = activeAssignments.find((a) => a.memberId === memberId);
    if (!targetMember) return;

    const ok = await onCreateAppointment({
      memberId: targetMember.memberId,
      memberName: targetMember.memberName,
      appointmentDate,
      appointmentTime,
      timezone,
      durationMin,
      focusArea,
      notes,
      status: 'onaylandı',
    });

    if (ok) {
      setSuccessMsg(
        t('trainer.appointments.scheduledSuccess', {
          name: targetMember.memberName,
          date: formatTurkishDate(appointmentDate, locale),
          time: appointmentTime,
        })
      );
      setFocusArea('');
      setNotes('');
    }
  };

  const visibleAppointments = appointments.filter((a) =>
    statusFilter === 'ALL' ? true : a.status === statusFilter
  );

  return (
    <div className="space-y-8">
      {/* Yeni Birebir Antrenman Randevusu Planlama */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4"
      >
        <div className="border-b border-white/[0.08] pb-3">
          <h2 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#00ff66]" />
            <span>{t('trainer.appointments.formTitle')}</span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            {t('trainer.appointments.formSubtitle')}
          </p>
        </div>

        {activeAssignments.length === 0 ? (
          <p className="text-xs text-amber-300">
            {t('trainer.appointments.noMembersWarning')}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-4">
                <label
                  htmlFor="tapt-member"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.appointments.memberLabel')}
                </label>
                <select
                  id="tapt-member"
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {activeAssignments.map((a) => (
                    <option key={a.memberId} value={a.memberId}>
                      {a.memberName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="tapt-date"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.appointments.dateLabel')}
                </label>
                <input
                  id="tapt-date"
                  type="date"
                  required
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="tapt-time"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.appointments.timeLabel')}
                </label>
                <input
                  id="tapt-time"
                  type="time"
                  required
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="tapt-duration"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.appointments.durationLabel')}
                </label>
                <input
                  id="tapt-duration"
                  type="number"
                  min={15}
                  max={180}
                  step={15}
                  required
                  value={durationMin}
                  onChange={(e) => setDurationMin(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="tapt-focus"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.appointments.focusLabel')}
                </label>
                <input
                  id="tapt-focus"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={focusArea}
                  onChange={(e) => setFocusArea(e.target.value)}
                  placeholder={t('trainer.appointments.focusPlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="tapt-timezone"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.appointments.timezoneLabel')}
                </label>
                <select
                  id="tapt-timezone"
                  value={timezone}
                  onChange={(e) =>
                    setTimezone(e.target.value as SupportedTimezone)
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <option key={tz.id} value={tz.id}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="tapt-notes"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.appointments.notesLabel')}
                </label>
                <input
                  id="tapt-notes"
                  type="text"
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('trainer.appointments.notesPlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
                />
              </div>
            </div>

            {actionError && (
              <p className="text-xs text-amber-400" role="alert">
                {actionError}
              </p>
            )}
            {successMsg && (
              <p
                className="text-xs text-[#00ff66] inline-flex items-center gap-1.5"
                role="status"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMsg}</span>
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={Boolean(busyKey)}
                className="px-5 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{t('trainer.appointments.submitBtn')}</span>
              </button>
            </div>
          </>
        )}
      </form>

      {/* Randevu Yönetim Listesi */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#e2e8f0]">
              {t('trainer.appointments.listTitle', {
                count: visibleAppointments.length,
              })}
            </h3>
            <p className="text-xs text-[#94a3b8]">
              {t('trainer.appointments.listSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                    : 'bg-[#121416] border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {t(f.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('trainer.appointments.loading')}
          </p>
        ) : visibleAppointments.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-6 text-center">
            {t('trainer.appointments.emptyList')}
          </p>
        ) : (
          <div className="space-y-3">
            {visibleAppointments.map((apt) => {
              const isBusy = busyKey === apt.id;
              const isTerminal =
                apt.status === 'tamamlandı' || apt.status === 'iptal edildi';
              const isEditingSchedule = rescheduleId === apt.id;

              return (
                <div
                  key={apt.id}
                  className="p-4 rounded-lg bg-[#121416] border border-white/[0.08] space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                        <span
                          className={`font-semibold ${
                            apt.status === 'onaylandı'
                              ? 'text-[#00ff66]'
                              : apt.status === 'beklemede'
                              ? 'text-amber-300'
                              : apt.status === 'tamamlandı'
                              ? 'text-[#38bdf8]'
                              : 'text-red-400'
                          }`}
                        >
                          {t(`workouts.coaching.status.${apt.status}`, {
                            defaultValue: apt.status,
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#e2e8f0] font-medium">
                          {apt.memberName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatTurkishDate(apt.appointmentDate, locale)} ·{' '}
                          {apt.appointmentTime} ({apt.durationMin}{' '}
                          {t('common.minShort')})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {apt.requestedBy === 'uye'
                            ? t('trainer.appointments.requestedByMember')
                            : t('trainer.appointments.requestedByTrainer')}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-[#e2e8f0]">
                        {apt.focusArea}
                      </p>
                      <p className="text-[11px] text-[#94a3b8]">
                        {t('trainer.appointments.timezonePrefix', {
                          tz: apt.timezone || 'Europe/Istanbul',
                        })}
                      </p>
                      {apt.rescheduledFrom && (
                        <p className="text-[11px] text-amber-300">
                          {t('trainer.appointments.prevTimePrefix', {
                            prev: apt.rescheduledFrom,
                          })}
                        </p>
                      )}
                      {apt.cancelReason && (
                        <p className="text-[11px] text-red-300">
                          {t('trainer.appointments.cancelReasonPrefix', {
                            reason: apt.cancelReason,
                          })}
                        </p>
                      )}
                      {apt.notes && (
                        <p className="text-xs text-[#94a3b8]">{apt.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start">
                      {!isTerminal && apt.status === 'beklemede' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onUpdateAppointment(apt.id, { status: 'onaylandı' })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{t('trainer.appointments.approveBtn')}</span>
                        </button>
                      )}

                      {!isTerminal && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onUpdateAppointment(apt.id, {
                                status: 'tamamlandı',
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-[#38bdf8]/40 text-[#38bdf8] text-xs font-semibold hover:bg-[#38bdf8] hover:text-[#121416] cursor-pointer disabled:opacity-50"
                          >
                            {t('trainer.appointments.completeBtn')}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRescheduleId(
                                isEditingSchedule ? null : apt.id
                              );
                              setRescheduleDate(apt.appointmentDate);
                              setRescheduleTime(apt.appointmentTime);
                              setRescheduleTz(
                                (apt.timezone as SupportedTimezone) ||
                                  'Europe/Istanbul'
                              );
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] text-xs font-semibold hover:border-[#00ff66] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>{t('trainer.appointments.changeTimeBtn')}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onUpdateAppointment(apt.id, {
                                status: 'iptal edildi',
                                cancelReason: t(
                                  'trainer.appointments.cancelByTrainerReason'
                                ),
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#94a3b8] hover:text-red-400 hover:border-red-500/40 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{t('trainer.appointments.cancelBtn')}</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDeleteAppointment(apt.id)}
                        aria-label={t('trainer.appointments.deleteAria')}
                        className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#94a3b8] hover:text-red-400 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditingSchedule && (
                    <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-end gap-3">
                      <div>
                        <label className="block text-[11px] text-[#94a3b8] mb-1">
                          {t('trainer.appointments.newDateLabel')}
                        </label>
                        <input
                          type="date"
                          value={rescheduleDate}
                          onChange={(e) => setRescheduleDate(e.target.value)}
                          className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#94a3b8] mb-1">
                          {t('trainer.appointments.newTimeLabel')}
                        </label>
                        <input
                          type="time"
                          value={rescheduleTime}
                          onChange={(e) => setRescheduleTime(e.target.value)}
                          className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#94a3b8] mb-1">
                          {t('trainer.appointments.timezoneLabel')}
                        </label>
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
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          const ok = await onUpdateAppointment(apt.id, {
                            appointmentDate: rescheduleDate,
                            appointmentTime: rescheduleTime,
                            timezone: rescheduleTz,
                            rescheduledFrom: `${apt.appointmentDate} ${apt.appointmentTime}`,
                            status:
                              apt.status === 'beklemede'
                                ? 'onaylandı'
                                : apt.status,
                          });
                          if (ok) setRescheduleId(null);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold cursor-pointer"
                      >
                        {t('trainer.appointments.saveTimeBtn')}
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
