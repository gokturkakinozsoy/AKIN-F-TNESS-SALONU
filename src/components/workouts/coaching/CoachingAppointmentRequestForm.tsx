import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SupportedTimezone } from '../../../types/fitness';
import type { MemberRequestAppointmentInput } from '../../../hooks/useMemberCoaching';
import { getTodayDateString } from '../../../hooks/useWorkoutLogs';
import { SUPPORTED_TIMEZONES } from '../../../services/appointmentCalendarService';

interface CoachingAppointmentRequestFormProps {
  trainerName: string;
  busyKey: string | null;
  onRequestAppointment: (
    input: MemberRequestAppointmentInput
  ) => Promise<boolean>;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function CoachingAppointmentRequestForm({
  trainerName,
  busyKey,
  onRequestAppointment,
  onCancel,
  onSuccess,
}: CoachingAppointmentRequestFormProps) {
  const { t } = useTranslation();
  const [appointmentDate, setAppointmentDate] = useState(getTodayDateString());
  const [appointmentTime, setAppointmentTime] = useState('18:00');
  const [timezone, setTimezone] = useState<SupportedTimezone>('Europe/Istanbul');
  const [durationMin, setDurationMin] = useState(60);
  const [focusArea, setFocusArea] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onRequestAppointment({
      appointmentDate,
      appointmentTime,
      timezone,
      durationMin,
      focusArea,
      notes,
    });
    if (ok) {
      setFocusArea('');
      setNotes('');
      onSuccess();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#1a1d20] border border-[#00ff66]/30 rounded-xl p-5 space-y-4"
    >
      <div className="border-b border-white/[0.08] pb-3">
        <h3 className="text-sm font-bold text-[#e2e8f0]">
          {t('workouts.coaching.requestFormTitle', { name: trainerName })}
        </h3>
        <p className="text-xs text-[#94a3b8]">
          {t('workouts.coaching.requestFormDesc')}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
        <div className="sm:col-span-3">
          <label
            htmlFor="member-apt-date"
            className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
          >
            {t('workouts.coaching.dateLabel')}
          </label>
          <input
            id="member-apt-date"
            type="date"
            required
            value={appointmentDate}
            onChange={(e) => setAppointmentDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="member-apt-time"
            className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
          >
            {t('workouts.coaching.timeLabel')}
          </label>
          <input
            id="member-apt-time"
            type="time"
            required
            value={appointmentTime}
            onChange={(e) => setAppointmentTime(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="member-apt-dur"
            className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
          >
            {t('workouts.coaching.durationLabel')}
          </label>
          <input
            id="member-apt-dur"
            type="number"
            min={15}
            max={180}
            required
            value={durationMin}
            onChange={(e) => setDurationMin(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] tabular-nums"
          />
        </div>

        <div className="sm:col-span-5">
          <label
            htmlFor="member-apt-focus"
            className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
          >
            {t('workouts.coaching.focusLabel')}
          </label>
          <input
            id="member-apt-focus"
            type="text"
            required
            maxLength={120}
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder={t('workouts.coaching.focusPlaceholder')}
            className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
          />
        </div>

        <div className="sm:col-span-5">
          <label
            htmlFor="member-apt-tz"
            className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
          >
            {t('workouts.coaching.timezoneLabel')}
          </label>
          <select
            id="member-apt-tz"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value as SupportedTimezone)}
            className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
          >
            {SUPPORTED_TIMEZONES.map((tz) => (
              <option key={tz.id} value={tz.id}>
                {tz.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-7">
          <label
            htmlFor="member-apt-notes"
            className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
          >
            {t('workouts.coaching.notesLabel')}
          </label>
          <input
            id="member-apt-notes"
            type="text"
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('workouts.coaching.notesPlaceholder')}
            className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] cursor-pointer"
        >
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={Boolean(busyKey)}
          className="px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50"
        >
          {busyKey
            ? t('workouts.coaching.sending')
            : t('workouts.coaching.sendRequestBtn')}
        </button>
      </div>
    </form>
  );
}
