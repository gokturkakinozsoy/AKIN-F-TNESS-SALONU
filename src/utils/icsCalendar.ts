import type {
  AppointmentDoc,
  GroupClassDoc,
  GymDayOfWeek,
  SupportedTimezone,
  TrainingAppointmentDoc,
} from '../types/fitness';
import { addDaysToDateStr, getTurkeyDateStr, parseDateParts } from './membershipHelpers';

const DAY_TO_JS_WEEKDAY: Record<GymDayOfWeek, number> = {
  Pazar: 0,
  Pazartesi: 1,
  Salı: 2,
  Çarşamba: 3,
  Perşembe: 4,
  Cuma: 5,
  Cumartesi: 6,
};

const DAY_TO_ICS_BYDAY: Record<GymDayOfWeek, string> = {
  Pazartesi: 'MO',
  Salı: 'TU',
  Çarşamba: 'WE',
  Perşembe: 'TH',
  Cuma: 'FR',
  Cumartesi: 'SA',
  Pazar: 'SU',
};

const FALLBACK_TZ_OFFSET_MIN: Record<string, number> = {
  'Europe/Istanbul': 180,
  'Europe/Berlin': 60,
  'Europe/London': 0,
  UTC: 0,
};

/**
 * Verilen YYYY-MM-DD + HH:MM tarihini hedef saat diliminden UTC Date nesnesine dönüştürür.
 */
export function zonedDateTimeToUtc(
  dateStr: string,
  timeHHMM: string,
  timeZone: string = 'Europe/Istanbul'
): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(timeHHMM)) {
    return null;
  }

  const { year, month, day } = parseDateParts(dateStr);
  const [hours, minutes] = timeHHMM.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;

  const naiveUtcMs = Date.UTC(year, month - 1, day, hours, minutes, 0, 0);

  if (timeZone === 'Europe/Istanbul') {
    return new Date(naiveUtcMs - 180 * 60_000);
  }
  if (timeZone === 'UTC') {
    return new Date(naiveUtcMs);
  }

  try {
    const dtf = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = dtf.formatToParts(new Date(naiveUtcMs));
    const lookup = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    const tzAsUtcMs = Date.UTC(
      lookup('year'),
      lookup('month') - 1,
      lookup('day'),
      lookup('hour') === 24 ? 0 : lookup('hour'),
      lookup('minute'),
      lookup('second')
    );
    const offsetMs = tzAsUtcMs - naiveUtcMs;
    return new Date(naiveUtcMs - offsetMs);
  } catch {
    const fallbackMin = FALLBACK_TZ_OFFSET_MIN[timeZone] ?? 180;
    return new Date(naiveUtcMs - fallbackMin * 60_000);
  }
}

export function formatIcsUtcTimestamp(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}${ss}Z`;
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .trim();
}

function foldIcsLine(line: string): string {
  if (line.length <= 74) return line;
  const chunks: string[] = [];
  let cursor = 0;
  chunks.push(line.slice(0, 74));
  cursor = 74;
  while (cursor < line.length) {
    chunks.push(` ${line.slice(cursor, cursor + 73)}`);
    cursor += 73;
  }
  return chunks.join('\r\n');
}

function wrapVCalendar(events: string[], calName = 'Akın Fitness Salonu'): string {
  const header = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Akin Fitness Salonu//Takvim Entegrasyonu//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(calName)}`),
    'X-WR-TIMEZONE:Europe/Istanbul',
  ];
  return [...header, ...events, 'END:VCALENDAR', ''].join('\r\n');
}

function buildVEventBlock(params: {
  uid: string;
  startUtc: Date;
  endUtc: Date;
  summary: string;
  description: string;
  location: string;
  rrule?: string;
  alarmMinutesBefore?: number;
  alarmDescription?: string;
  dtStamp?: Date;
}): string {
  const stamp = formatIcsUtcTimestamp(params.dtStamp ?? new Date());
  const alarmMinutes = Math.max(5, Math.round(params.alarmMinutesBefore ?? 60));
  const lines = [
    'BEGIN:VEVENT',
    foldIcsLine(`UID:${params.uid}`),
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsUtcTimestamp(params.startUtc)}`,
    `DTEND:${formatIcsUtcTimestamp(params.endUtc)}`,
    foldIcsLine(`SUMMARY:${escapeIcsText(params.summary)}`),
    foldIcsLine(`DESCRIPTION:${escapeIcsText(params.description)}`),
    foldIcsLine(`LOCATION:${escapeIcsText(params.location)}`),
    'STATUS:CONFIRMED',
  ];

  if (params.rrule) {
    lines.push(params.rrule);
  }

  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `TRIGGER:-PT${alarmMinutes}M`,
    foldIcsLine(
      `DESCRIPTION:${escapeIcsText(
        params.alarmDescription || `${params.summary} 1 saat sonra başlıyor`
      )}`
    ),
    'END:VALARM',
    'END:VEVENT'
  );

  return lines.join('\r\n');
}

export interface ResolvedClassOccurrence {
  dateStr: string;
  startTime: string;
  startUtc: Date;
  endUtc: Date;
  byDay: string;
}

/**
 * Grup dersi için aktif veya yaklaşan bir sonraki ders saatini TRT (UTC+3) üzerinden hesaplar.
 */
export function resolveNextGroupClassOccurrence(
  cls: GroupClassDoc,
  now: Date = new Date()
): ResolvedClassOccurrence | null {
  const timeStr = /^\d{2}:\d{2}$/.test(cls.startTime) ? cls.startTime : '18:00';
  const durationMs = Math.max(15, Number(cls.durationMin) || 50) * 60_000;
  const byDay = DAY_TO_ICS_BYDAY[cls.dayOfWeek] || 'MO';
  const targetWeekday = DAY_TO_JS_WEEKDAY[cls.dayOfWeek];

  // 1) Kayıtlı classDate gelecekteyse (veya son 5 dk içindeyse) doğrudan onu kullan
  if (cls.classDate && /^\d{4}-\d{2}-\d{2}$/.test(cls.classDate)) {
    const directStart = zonedDateTimeToUtc(cls.classDate, timeStr, 'Europe/Istanbul');
    if (directStart && directStart.getTime() >= now.getTime() - 5 * 60_000) {
      return {
        dateStr: cls.classDate,
        startTime: timeStr,
        startUtc: directStart,
        endUtc: new Date(directStart.getTime() + durationMs),
        byDay,
      };
    }
  }

  // 2) Tarihi geçmiş haftalık dersleri bugünden itibaren bir sonraki eşleşen haftanın gününe ilerlet
  const todayTrt = getTurkeyDateStr(now);
  for (let offset = 0; offset <= 7; offset++) {
    const candidateDate = addDaysToDateStr(todayTrt, offset);
    const { year, month, day } = parseDateParts(candidateDate);
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (targetWeekday !== undefined && weekday !== targetWeekday) continue;

    const startUtc = zonedDateTimeToUtc(candidateDate, timeStr, 'Europe/Istanbul');
    if (startUtc && startUtc.getTime() >= now.getTime() - 5 * 60_000) {
      return {
        dateStr: candidateDate,
        startTime: timeStr,
        startUtc,
        endUtc: new Date(startUtc.getTime() + durationMs),
        byDay,
      };
    }
  }

  // Fallback: 7 gün sonraya al
  const fallbackDate = addDaysToDateStr(todayTrt, 7);
  const fallbackStart = zonedDateTimeToUtc(fallbackDate, timeStr, 'Europe/Istanbul');
  if (!fallbackStart) return null;
  return {
    dateStr: fallbackDate,
    startTime: timeStr,
    startUtc: fallbackStart,
    endUtc: new Date(fallbackStart.getTime() + durationMs),
    byDay,
  };
}

export function buildGroupClassVEvent(
  cls: GroupClassDoc,
  now: Date = new Date()
): string | null {
  const occ = resolveNextGroupClassOccurrence(cls, now);
  if (!occ) return null;

  const descriptionParts = [
    `Eğitmen: ${cls.instructorName}`,
    `Kategori: ${cls.category} (${cls.level})`,
    `Süre: ${cls.durationMin} dk`,
    cls.description ? `Detay: ${cls.description}` : '',
  ].filter(Boolean);

  return buildVEventBlock({
    uid: `class-${cls.id || cls.classId}@akinfitness.local`,
    startUtc: occ.startUtc,
    endUtc: occ.endUtc,
    summary: `${cls.title} · Akın Fitness`,
    description: descriptionParts.join('\n'),
    location: `Akın Fitness Salonu — ${cls.studioRoom}`,
    rrule: `RRULE:FREQ=WEEKLY;BYDAY=${occ.byDay}`,
    alarmMinutesBefore: 60,
    alarmDescription: `${cls.title} dersi 1 saat sonra (${cls.startTime} TRT) başlıyor.`,
    dtStamp: now,
  });
}

export function buildGroupClassIcs(
  cls: GroupClassDoc,
  now: Date = new Date()
): string | null {
  const event = buildGroupClassVEvent(cls, now);
  if (!event) return null;
  return wrapVCalendar([event], `${cls.title} | Akın Fitness`);
}

export function buildGroupClassesScheduleIcs(
  classes: GroupClassDoc[],
  calName: string = 'Akın Fitness Grup Dersleri',
  now: Date = new Date()
): string | null {
  const events = classes
    .map((cls) => buildGroupClassVEvent(cls, now))
    .filter((v): v is string => Boolean(v));
  if (events.length === 0) return null;
  return wrapVCalendar(events, calName);
}

export function resolveGymAppointmentUtc(apt: AppointmentDoc): Date | null {
  if (!apt.appointmentDate || !apt.appointmentSlot) return null;
  // Salon turu slotları her zaman salon yerel saatiyle (TRT / UTC+3) saklanır
  return zonedDateTimeToUtc(apt.appointmentDate, apt.appointmentSlot, 'Europe/Istanbul');
}

export function buildGymAppointmentIcs(
  apt: AppointmentDoc,
  now: Date = new Date()
): string | null {
  const startUtc = resolveGymAppointmentUtc(apt);
  if (!startUtc) return null;
  const endUtc = new Date(startUtc.getTime() + 30 * 60_000);

  const description = [
    `Üye: ${apt.fullName}`,
    `Hedef: ${apt.goal} (${apt.level})`,
    `Saat Dilimi: ${apt.timezone || 'Europe/Istanbul'}`,
    `Salon Saati: ${apt.appointmentDate} ${apt.appointmentSlot} TRT`,
  ].join('\n');

  const event = buildVEventBlock({
    uid: `tour-${apt.id}@akinfitness.local`,
    startUtc,
    endUtc,
    summary: 'Salon Tanıtım Randevusu · Akın Fitness',
    description,
    location: 'Akın Fitness Salonu · Resepsiyon',
    alarmMinutesBefore: 60,
    alarmDescription: `Salon tanıtım randevunuz 1 saat sonra (${apt.appointmentSlot} TRT) başlıyor.`,
    dtStamp: now,
  });

  return wrapVCalendar([event], 'Akın Fitness Randevum');
}

export function resolveTrainingAppointmentUtc(
  apt: TrainingAppointmentDoc
): Date | null {
  if (!apt.appointmentDate || !apt.appointmentTime) return null;
  const tz: SupportedTimezone =
    (apt.timezone as SupportedTimezone) || 'Europe/Istanbul';
  return zonedDateTimeToUtc(apt.appointmentDate, apt.appointmentTime, tz);
}

export function buildTrainingAppointmentIcs(
  apt: TrainingAppointmentDoc,
  now: Date = new Date()
): string | null {
  const startUtc = resolveTrainingAppointmentUtc(apt);
  if (!startUtc) return null;
  const durationMs = Math.max(15, Number(apt.durationMin) || 60) * 60_000;
  const endUtc = new Date(startUtc.getTime() + durationMs);

  const description = [
    `Antrenör: ${apt.trainerName}`,
    `Odak: ${apt.focusArea}`,
    `Süre: ${apt.durationMin} dk`,
    apt.notes ? `Not: ${apt.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const event = buildVEventBlock({
    uid: `pt-${apt.id}@akinfitness.local`,
    startUtc,
    endUtc,
    summary: `1:1 Antrenman: ${apt.focusArea} · Akın Fitness`,
    description,
    location: 'Akın Fitness Salonu · Kişisel Antrenman Alanı',
    alarmMinutesBefore: 60,
    alarmDescription: `${apt.trainerName} ile ${apt.focusArea} seansınız 1 saat sonra başlıyor.`,
    dtStamp: now,
  });

  return wrapVCalendar([event], '1:1 Antrenman Randevum');
}

export function sanitizeIcsFilename(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${clean || 'akin-fitness-takvim'}.ics`;
}

export function downloadIcsFile(filename: string, icsContent: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const safeName = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
