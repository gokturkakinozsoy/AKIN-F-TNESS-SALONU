import React, { useMemo } from 'react';
import { Calendar, Clock, Globe, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { collection, limit, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { useFirestoreCollectionQuery } from '../../hooks/useFirestoreSubscriptionQuery';
import type { AppointmentSlotDoc, SupportedTimezone } from '../../types/fitness';
import {
  buildSlotId,
  buildUpcomingCalendarDays,
  DEFAULT_PT_SLOT_CAPACITY,
  DEFAULT_TOUR_SLOT_CAPACITY,
  formatSlotTimeInTimezone,
  STANDARD_GYM_TIME_SLOTS,
  SUPPORTED_TIMEZONES,
} from '../../services/appointmentCalendarService';
import { getTurkeyDateStr, getTurkeyTimeStr } from '../../utils/membershipHelpers';

interface AppointmentCalendarPickerProps {
  slotType: 'tour' | 'pt';
  trainerId?: string;
  selectedDate: string;
  selectedTime: string;
  timezone: SupportedTimezone;
  onChangeDate: (date: string) => void;
  onChangeTime: (time: string) => void;
  onChangeTimezone: (tz: SupportedTimezone) => void;
  compact?: boolean;
}

export default function AppointmentCalendarPicker({
  slotType,
  trainerId,
  selectedDate,
  selectedTime,
  timezone,
  onChangeDate,
  onChangeTime,
  onChangeTimezone,
  compact = false,
}: AppointmentCalendarPickerProps) {
  const { t } = useTranslation();
  const todayStr = useMemo(() => getTurkeyDateStr(), []);
  const currentTimeStr = useMemo(() => getTurkeyTimeStr(), []);
  const days = useMemo(() => buildUpcomingCalendarDays(14, todayStr), [todayStr]);
  const { data: slotDocs } = useFirestoreCollectionQuery<AppointmentSlotDoc>({
    queryKey: ['appointmentSlots', slotType],
    firestorePath: 'appointmentSlots',
    silentError: true,
    buildQuery: () =>
      query(
        collection(db, 'appointmentSlots'),
        where('slotType', '==', slotType),
        limit(200)
      ),
    mapSnapshot: (snap) =>
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AppointmentSlotDoc, 'id'>),
      })),
  });

  const slotMap = useMemo(() => {
    const nextMap: Record<string, AppointmentSlotDoc> = {};
    for (const s of slotDocs) {
      nextMap[s.id] = s;
    }
    return nextMap;
  }, [slotDocs]);

  const activeTzMeta = useMemo(
    () => SUPPORTED_TIMEZONES.find((tz) => tz.id === timezone) || SUPPORTED_TIMEZONES[0],
    [timezone]
  );

  const defaultCapacity =
    slotType === 'pt' ? DEFAULT_PT_SLOT_CAPACITY : DEFAULT_TOUR_SLOT_CAPACITY;

  return (
    <div className="space-y-4">
      {/* Saat Dilimi Seçimi */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#121416] border border-white/[0.08] rounded-xl px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
          <Globe className="w-4 h-4 text-[#00ff66] shrink-0" />
          <span>{t('appointments.timezoneBanner')}</span>
        </div>
        <select
          value={timezone}
          onChange={(e) => onChangeTimezone(e.target.value as SupportedTimezone)}
          aria-label={t('appointments.timezoneSelectAria')}
          className="bg-[#1a1d20] border border-white/[0.12] rounded-lg px-3 py-1.5 text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
        >
          {SUPPORTED_TIMEZONES.map((tz) => (
            <option key={tz.id} value={tz.id}>
              {tz.label}
            </option>
          ))}
        </select>
      </div>

      {/* 14 Günlük Tarih Şeridi */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-[#94a3b8] inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
            {t('appointments.selectDateHeading')}
          </span>
          <span className="text-[11px] text-[#94a3b8]">
            {days.find((d) => d.dateStr === selectedDate)?.fullLabel || selectedDate}
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 -mx-1 px-1">
          {days.map((day) => {
            const isSelected = day.dateStr === selectedDate;
            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => onChangeDate(day.dateStr)}
                className={`min-w-[66px] px-2.5 py-2 rounded-xl border text-center transition-colors cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#00ff66] text-[#121416] border-[#00ff66] font-bold'
                    : 'bg-[#121416] text-[#e2e8f0] border-white/[0.08] hover:border-white/25'
                }`}
              >
                <div
                  className={`text-[10px] uppercase tracking-wider ${
                    isSelected ? 'text-[#121416]/80' : 'text-[#94a3b8]'
                  }`}
                >
                  {day.isToday ? t('appointments.today') : day.weekdayShort}
                </div>
                <div className="text-base font-bold leading-tight tabular-nums mt-0.5">
                  {day.dayNum}
                </div>
                <div
                  className={`text-[10px] ${
                    isSelected ? 'text-[#121416]/80' : 'text-[#94a3b8]'
                  }`}
                >
                  {day.monthShort}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Saat & Kontenjan Izgarası */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-[#94a3b8] inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
            {t('appointments.availableSlotsHeading')}
          </span>
          {timezone !== 'Europe/Istanbul' && (
            <span className="text-[11px] text-sky-300">
              {t('appointments.timezoneConversionHint', { tz: activeTzMeta.shortLabel })}
            </span>
          )}
        </div>

        <div
          className={`grid gap-2 ${
            compact
              ? 'grid-cols-2 sm:grid-cols-5'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
          }`}
        >
          {STANDARD_GYM_TIME_SLOTS.map((slotTime) => {
            const slotId = buildSlotId({
              slotType,
              date: selectedDate,
              time: slotTime,
              trainerId,
            });
            const docData = slotMap[slotId];
            const capacity = docData?.capacity ?? defaultCapacity;
            const bookedCount = docData?.bookedCount ?? 0;
            const remaining = Math.max(0, capacity - bookedCount);
            const isBlocked = Boolean(docData?.isBlocked);
            const isPastToday =
              selectedDate === todayStr && slotTime <= currentTimeStr;
            const isFull = remaining === 0;
            const disabled = isBlocked || isFull || isPastToday;
            const isSelected = selectedTime === slotTime;
            const convertedTime = formatSlotTimeInTimezone(slotTime, timezone);

            return (
              <button
                key={slotTime}
                type="button"
                disabled={disabled}
                onClick={() => onChangeTime(slotTime)}
                className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#e2e8f0] ring-1 ring-[#00ff66]/40'
                    : disabled
                    ? 'bg-[#121416]/50 border-white/[0.04] text-[#64748b] opacity-55'
                    : 'bg-[#121416] border-white/[0.08] text-[#e2e8f0] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-bold tabular-nums">{slotTime}</span>
                  <span
                    className={`text-[10px] font-semibold tabular-nums ${
                      isBlocked
                        ? 'text-red-400'
                        : isFull
                        ? 'text-amber-400'
                        : remaining === 1
                        ? 'text-amber-300'
                        : 'text-[#00ff66]'
                    }`}
                  >
                    {isBlocked
                      ? t('appointments.slotBlocked')
                      : isPastToday
                      ? t('appointments.slotPast')
                      : isFull
                      ? t('appointments.slotFull')
                      : slotType === 'pt'
                      ? t('appointments.slotAvailable')
                      : t('appointments.slotSpotsLeft', { remaining, capacity })}
                  </span>
                </div>

                <div className="mt-1 flex items-center justify-between text-[10px] text-[#94a3b8]">
                  <span>
                    {timezone !== 'Europe/Istanbul'
                      ? `${convertedTime} ${activeTzMeta.shortLabel}`
                      : 'TRT'}
                  </span>
                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                    <Users className="w-2.5 h-2.5" />
                    {bookedCount}/{capacity}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
