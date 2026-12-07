import {
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { SupportedTimezone } from '../types/fitness';
import {
  addDaysToDateStr,
  getTurkeyDateStr,
  parseDateParts,
} from '../utils/membershipHelpers';

export const SUPPORTED_TIMEZONES: Array<{
  id: SupportedTimezone;
  label: string;
  shortLabel: string;
  offsetHoursFromUtc: number;
}> = [
  { id: 'Europe/Istanbul', label: 'İstanbul (TRT / UTC+3)', shortLabel: 'TRT', offsetHoursFromUtc: 3 },
  { id: 'Europe/Berlin', label: 'Avrupa / Berlin (CET / UTC+1)', shortLabel: 'CET', offsetHoursFromUtc: 1 },
  { id: 'Europe/London', label: 'Londra (GMT / UTC+0)', shortLabel: 'GMT', offsetHoursFromUtc: 0 },
  { id: 'UTC', label: 'Evrensel Saat (UTC)', shortLabel: 'UTC', offsetHoursFromUtc: 0 },
];

export const STANDARD_GYM_TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '13:00',
  '14:00',
  '15:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
] as const;

export const DEFAULT_TOUR_SLOT_CAPACITY = 3;
export const DEFAULT_PT_SLOT_CAPACITY = 1;

export interface CalendarDayOption {
  dateStr: string;
  dayNum: string;
  monthShort: string;
  weekdayShort: string;
  fullLabel: string;
  isToday: boolean;
}

export function buildUpcomingCalendarDays(
  daysCount: number = 14,
  startDateStr: string = getTurkeyDateStr()
): CalendarDayOption[] {
  const days: CalendarDayOption[] = [];
  for (let i = 0; i < daysCount; i++) {
    const dateStr = addDaysToDateStr(startDateStr, i);
    const { year, month, day } = parseDateParts(dateStr);
    const dt = new Date(Date.UTC(year, month - 1, day));
    let monthShort = '';
    let weekdayShort = '';
    let fullLabel = dateStr;
    try {
      monthShort = dt.toLocaleDateString('tr-TR', { month: 'short', timeZone: 'UTC' });
      weekdayShort = dt.toLocaleDateString('tr-TR', { weekday: 'short', timeZone: 'UTC' });
      fullLabel = dt.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        weekday: 'short',
        timeZone: 'UTC',
      });
    } catch {
      monthShort = String(month).padStart(2, '0');
      weekdayShort = '';
    }
    days.push({
      dateStr,
      dayNum: String(day).padStart(2, '0'),
      monthShort,
      weekdayShort,
      fullLabel,
      isToday: i === 0,
    });
  }
  return days;
}

export function formatSlotTimeInTimezone(
  salonTimeHHMM: string,
  targetTimezone: SupportedTimezone
): string {
  const [hhRaw, mmRaw] = salonTimeHHMM.split(':').map(Number);
  if (!Number.isFinite(hhRaw) || !Number.isFinite(mmRaw)) return salonTimeHHMM;
  if (targetTimezone === 'Europe/Istanbul') return salonTimeHHMM;

  const tzMeta = SUPPORTED_TIMEZONES.find((t) => t.id === targetTimezone);
  const diffHours = (tzMeta?.offsetHoursFromUtc ?? 3) - 3;
  const totalMinutes = ((hhRaw * 60 + mmRaw + diffHours * 60) % 1440 + 1440) % 1440;
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function buildSlotId(params: {
  slotType: 'tour' | 'pt';
  date: string;
  time: string;
  trainerId?: string;
}): string {
  const compactTime = params.time.replace(':', '');
  if (params.slotType === 'pt' && params.trainerId) {
    const cleanTrainer = params.trainerId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 80);
    return `pt_${cleanTrainer}_${params.date}_${compactTime}`;
  }
  return `tour_${params.date}_${compactTime}`;
}

export function formatAppointmentDisplayLabel(
  dateStr: string,
  salonTime: string,
  timezone: SupportedTimezone = 'Europe/Istanbul'
): string {
  const { year, month, day } = parseDateParts(dateStr);
  let dateLabel = dateStr;
  try {
    dateLabel = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      weekday: 'short',
      timeZone: 'UTC',
    });
  } catch {
    dateLabel = dateStr;
  }

  const tzShort =
    SUPPORTED_TIMEZONES.find((t) => t.id === timezone)?.shortLabel || timezone;
  if (timezone === 'Europe/Istanbul') {
    return `${dateLabel} · ${salonTime} (${tzShort})`;
  }
  const converted = formatSlotTimeInTimezone(salonTime, timezone);
  return `${dateLabel} · ${salonTime} TRT / ${converted} ${tzShort}`;
}

export async function reserveAppointmentSlot(params: {
  slotType: 'tour' | 'pt';
  date: string;
  time: string;
  trainerId?: string;
}): Promise<string> {
  const slotId = buildSlotId(params);
  const capacity =
    params.slotType === 'pt' ? DEFAULT_PT_SLOT_CAPACITY : DEFAULT_TOUR_SLOT_CAPACITY;
  const slotRef = doc(db, 'appointmentSlots', slotId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(slotRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        slotId,
        slotType: params.slotType,
        date: params.date,
        time: params.time,
        capacity,
        bookedCount: 1,
        isBlocked: false,
        updatedAt: serverTimestamp(),
      };
      if (params.slotType === 'pt' && params.trainerId) {
        payload.trainerId = params.trainerId;
      }
      tx.set(slotRef, payload);
      return;
    }

    const data = snap.data() as {
      bookedCount?: number;
      capacity?: number;
      isBlocked?: boolean;
    };
    if (data.isBlocked) {
      throw new Error('Bu saat dilimi yönetici tarafından kapatılmıştır.');
    }
    const currentBooked = Number(data.bookedCount) || 0;
    const cap = Number(data.capacity) || capacity;
    if (currentBooked >= cap) {
      throw new Error('Seçilen saat diliminin kontenjanı dolmuştur.');
    }

    tx.update(slotRef, {
      bookedCount: currentBooked + 1,
      updatedAt: serverTimestamp(),
    });
  });

  return slotId;
}

export async function releaseAppointmentSlot(slotId?: string): Promise<void> {
  if (!slotId) return;
  const slotRef = doc(db, 'appointmentSlots', slotId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(slotRef);
      if (!snap.exists()) return;
      const currentBooked = Number((snap.data() as { bookedCount?: number }).bookedCount) || 0;
      if (currentBooked <= 0) return;
      tx.update(slotRef, {
        bookedCount: currentBooked - 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Slot release failure is non-fatal for historical appointments without slots
  }
}
