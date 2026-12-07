import type {
  BmiCategory,
  BodyCompositionStats,
  MuscleGroup,
  PersonalRecordItem,
  VolumeProgressionPoint,
  WeightLogDoc,
  WorkoutBadge,
  WorkoutLogDoc,
} from '../types/fitness';
import { addDaysToDateStr, addMonthsToDateStr } from './membershipHelpers';

export type ProgressRangePreset = '7d' | '1m' | '3m' | '6m' | 'all' | 'custom';

export interface DateRangeFilterInput {
  preset?: ProgressRangePreset;
  startDate?: string;
  endDate?: string;
}

export function resolveProgressDateBounds(
  rangeMonths: 1 | 3 | 6 | 0,
  todayStr: string,
  dateRange?: DateRangeFilterInput
): { startDate: string; endDate: string } {
  if (dateRange?.preset === 'custom') {
    const rawStart =
      dateRange.startDate && /^\d{4}-\d{2}-\d{2}$/.test(dateRange.startDate)
        ? dateRange.startDate
        : '';
    const rawEnd =
      dateRange.endDate && /^\d{4}-\d{2}-\d{2}$/.test(dateRange.endDate)
        ? dateRange.endDate
        : '';
    if (rawStart && rawEnd && rawStart > rawEnd) {
      return { startDate: rawEnd, endDate: rawStart };
    }
    return { startDate: rawStart, endDate: rawEnd };
  }
  if (dateRange?.preset === '7d') {
    return { startDate: addDaysToDateStr(todayStr, -6), endDate: todayStr };
  }
  if (dateRange?.preset === '1m') {
    return { startDate: addMonthsToDateStr(todayStr, -1), endDate: todayStr };
  }
  if (dateRange?.preset === '3m') {
    return { startDate: addMonthsToDateStr(todayStr, -3), endDate: todayStr };
  }
  if (dateRange?.preset === '6m') {
    return { startDate: addMonthsToDateStr(todayStr, -6), endDate: todayStr };
  }
  if (dateRange?.preset === 'all') {
    return { startDate: '', endDate: '' };
  }
  return {
    startDate: rangeMonths > 0 ? addMonthsToDateStr(todayStr, -rangeMonths) : '',
    endDate: '',
  };
}

function isDateWithinBounds(
  dateStr: string | undefined,
  bounds: { startDate: string; endDate: string }
): boolean {
  if (!dateStr) return false;
  if (bounds.startDate && dateStr < bounds.startDate) return false;
  if (bounds.endDate && dateStr > bounds.endDate) return false;
  return true;
}

export const MUSCLE_GROUPS: Array<{
  id: MuscleGroup;
  label: string;
  color: string;
}> = [
  { id: 'Göğüs', label: 'Göğüs', color: '#00ff66' },
  { id: 'Sırt', label: 'Sırt', color: '#38bdf8' },
  { id: 'Bacak', label: 'Bacak', color: '#fbbf24' },
  { id: 'Omuz', label: 'Omuz', color: '#a78bfa' },
  { id: 'Kol', label: 'Kol', color: '#f472b6' },
  { id: 'Karın / Core', label: 'Karın / Core', color: '#fb7185' },
  {
    id: 'Kardiyo / Tüm Vücut',
    label: 'Kardiyo / Tüm Vücut',
    color: '#94a3b8',
  },
];

const MUSCLE_COLOR_MAP: Record<MuscleGroup, string> = MUSCLE_GROUPS.reduce(
  (acc, item) => {
    acc[item.id] = item.color;
    return acc;
  },
  {} as Record<MuscleGroup, string>
);

export function inferMuscleGroup(log: WorkoutLogDoc): MuscleGroup {
  if (log.muscleGroup) return log.muscleGroup;

  const text = `${log.routineTitle || ''} ${log.notes || ''}`.toLocaleLowerCase('tr');
  if (/(göğüs|gogus|bench|chest|press|fly|şınav|sinav|dip)/.test(text)) {
    return 'Göğüs';
  }
  if (/(sırt|sirt|lat|row|pull|barfiks|deadlift|back)/.test(text)) {
    return 'Sırt';
  }
  if (/(bacak|squat|leg|lunge|calf|kalça|kalca|quad|hamstring)/.test(text)) {
    return 'Bacak';
  }
  if (/(omuz|shoulder|lateral|overhead|delt)/.test(text)) {
    return 'Omuz';
  }
  if (/(kol|biceps|triceps|curl|pushdown|arm|ön kol)/.test(text)) {
    return 'Kol';
  }
  if (/(karın|karin|core|plank|crunch|ab|mekik)/.test(text)) {
    return 'Karın / Core';
  }
  if (log.category === 'Kuvvet') {
    return 'Göğüs';
  }
  return 'Kardiyo / Tüm Vücut';
}

function getMondayKey(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  const wy = dt.getUTCFullYear();
  const wm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const wd = String(dt.getUTCDate()).padStart(2, '0');
  return `${wy}-${wm}-${wd}`;
}

function formatShortDayMonth(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}.${m}`;
}

export function formatMonthLabel(
  monthKey: string,
  locale: string = 'tr-TR'
): string {
  const [y, m] = monthKey.split('-').map(Number);
  try {
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return monthKey;
  }
}

export function formatFullMonthLabel(
  monthKey: string,
  locale: string = 'tr-TR'
): string {
  const [y, m] = monthKey.split('-').map(Number);
  try {
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return monthKey;
  }
}

export interface FrequencyBarPoint {
  key: string;
  label: string;
  count: number;
  target: number;
  sets: number;
  minutes: number;
}

export function buildWeeklyWorkoutCounts(
  logs: WorkoutLogDoc[],
  weeklyTarget: number,
  todayStr: string,
  weeksCount: number = 8
): FrequencyBarPoint[] {
  const currentMonday = getMondayKey(todayStr);
  const buckets = new Map<string, FrequencyBarPoint>();

  for (let i = weeksCount - 1; i >= 0; i--) {
    const wk = addDaysToDateStr(currentMonday, -i * 7);
    buckets.set(wk, {
      key: wk,
      label: formatShortDayMonth(wk),
      count: 0,
      target: weeklyTarget,
      sets: 0,
      minutes: 0,
    });
  }

  for (const log of logs) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(log.performedDate)) continue;
    const wk = getMondayKey(log.performedDate);
    const bucket = buckets.get(wk);
    if (bucket) {
      bucket.count += 1;
      bucket.sets += Number(log.completedSets) || 0;
      bucket.minutes += Number(log.durationMin) || 0;
    }
  }

  return Array.from(buckets.values());
}

export function buildMonthlyWorkoutCounts(
  logs: WorkoutLogDoc[],
  weeklyTarget: number,
  todayStr: string,
  monthsCount: number = 6,
  locale: string = 'tr-TR'
): FrequencyBarPoint[] {
  const [curY, curM] = todayStr.split('-').map(Number);
  const buckets = new Map<string, FrequencyBarPoint>();
  const monthlyTarget = Math.max(1, weeklyTarget * 4);

  for (let i = monthsCount - 1; i >= 0; i--) {
    const totalMonths = curY * 12 + (curM - 1) - i;
    const y = Math.floor(totalMonths / 12);
    const m = (totalMonths % 12) + 1;
    const monthKey = `${y}-${String(m).padStart(2, '0')}`;
    buckets.set(monthKey, {
      key: monthKey,
      label: formatMonthLabel(monthKey, locale),
      count: 0,
      target: monthlyTarget,
      sets: 0,
      minutes: 0,
    });
  }

  for (const log of logs) {
    const mk = log.performedDate?.slice(0, 7);
    if (!mk) continue;
    const bucket = buckets.get(mk);
    if (bucket) {
      bucket.count += 1;
      bucket.sets += Number(log.completedSets) || 0;
      bucket.minutes += Number(log.durationMin) || 0;
    }
  }

  return Array.from(buckets.values());
}

export interface MuscleDistributionItem {
  group: MuscleGroup;
  sessions: number;
  sets: number;
  minutes: number;
  pct: number;
  color: string;
}

export function buildMuscleGroupDistribution(
  logs: WorkoutLogDoc[],
  dateRange?: DateRangeFilterInput,
  todayStr?: string
): {
  totalSessions: number;
  totalSets: number;
  items: MuscleDistributionItem[];
} {
  const bounds =
    dateRange && todayStr
      ? resolveProgressDateBounds(0, todayStr, dateRange)
      : { startDate: '', endDate: '' };
  const scopedLogs =
    bounds.startDate || bounds.endDate
      ? logs.filter((log) => isDateWithinBounds(log.performedDate, bounds))
      : logs;

  const map = new Map<
    MuscleGroup,
    { sessions: number; sets: number; minutes: number }
  >();

  for (const log of scopedLogs) {
    const group = inferMuscleGroup(log);
    const cur = map.get(group) || { sessions: 0, sets: 0, minutes: 0 };
    cur.sessions += 1;
    cur.sets += Number(log.completedSets) || 0;
    cur.minutes += Number(log.durationMin) || 0;
    map.set(group, cur);
  }

  const totalSessions = scopedLogs.length;
  const totalSets = scopedLogs.reduce((s, l) => s + (Number(l.completedSets) || 0), 0);

  const items: MuscleDistributionItem[] = Array.from(map.entries())
    .map(([group, val]) => ({
      group,
      sessions: val.sessions,
      sets: val.sets,
      minutes: val.minutes,
      pct:
        totalSessions > 0 ? Math.round((val.sessions / totalSessions) * 100) : 0,
      color: MUSCLE_COLOR_MAP[group] || '#00ff66',
    }))
    .sort((a, b) => b.sessions - a.sessions || b.sets - a.sets);

  return { totalSessions, totalSets, items };
}

export interface WeightProgressionPoint {
  id: string;
  date: string;
  label: string;
  weightKg: number;
  sets: number;
  routineTitle: string;
  muscleGroup: MuscleGroup;
}

export function buildWeightProgressionSeries(
  logs: WorkoutLogDoc[],
  muscleFilter: MuscleGroup | 'Tümü',
  rangeMonths: 1 | 3 | 6 | 0,
  todayStr: string,
  dateRange?: DateRangeFilterInput
): {
  points: WeightProgressionPoint[];
  startWeight: number | null;
  latestWeight: number | null;
  maxWeight: number | null;
  deltaKg: number | null;
  deltaPct: number | null;
} {
  const bounds = resolveProgressDateBounds(rangeMonths, todayStr, dateRange);

  const filtered = logs
    .filter((log) => {
      if ((Number(log.weightKg) || 0) <= 0) return false;
      if ((bounds.startDate || bounds.endDate) && !isDateWithinBounds(log.performedDate, bounds)) {
        return false;
      }
      if (muscleFilter !== 'Tümü' && inferMuscleGroup(log) !== muscleFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.performedDate !== b.performedDate) {
        return a.performedDate.localeCompare(b.performedDate);
      }
      return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0);
    });

  const points: WeightProgressionPoint[] = filtered.map((log) => ({
    id: log.id,
    date: log.performedDate,
    label: formatShortDayMonth(log.performedDate),
    weightKg: Number(log.weightKg),
    sets: Number(log.completedSets) || 0,
    routineTitle: log.routineTitle,
    muscleGroup: inferMuscleGroup(log),
  }));

  if (points.length === 0) {
    return {
      points: [],
      startWeight: null,
      latestWeight: null,
      maxWeight: null,
      deltaKg: null,
      deltaPct: null,
    };
  }

  const startWeight = points[0].weightKg;
  const latestWeight = points[points.length - 1].weightKg;
  const maxWeight = Math.max(...points.map((p) => p.weightKg));
  const deltaKg = Number((latestWeight - startWeight).toFixed(1));
  const deltaPct =
    startWeight > 0 ? Math.round(((latestWeight - startWeight) / startWeight) * 100) : 0;

  return {
    points,
    startWeight,
    latestWeight,
    maxWeight,
    deltaKg,
    deltaPct,
  };
}

export interface BodyWeightPoint {
  id: string;
  date: string;
  label: string;
  weightKg: number;
  notes?: string;
}

export function buildBodyWeightSeries(
  weightLogs: WeightLogDoc[],
  rangeMonths: 1 | 3 | 6 | 0,
  todayStr: string,
  dateRange?: DateRangeFilterInput
): {
  points: BodyWeightPoint[];
  startWeight: number | null;
  latestWeight: number | null;
  minWeight: number | null;
  maxWeight: number | null;
  deltaKg: number | null;
} {
  const bounds = resolveProgressDateBounds(rangeMonths, todayStr, dateRange);

  const points: BodyWeightPoint[] = weightLogs
    .filter((w) =>
      bounds.startDate || bounds.endDate
        ? isDateWithinBounds(w.recordedDate, bounds)
        : true
    )
    .sort((a, b) => {
      if (a.recordedDate !== b.recordedDate) {
        return a.recordedDate.localeCompare(b.recordedDate);
      }
      return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0);
    })
    .map((w) => ({
      id: w.id,
      date: w.recordedDate,
      label: formatShortDayMonth(w.recordedDate),
      weightKg: Number(w.weightKg),
      notes: w.notes,
    }));

  if (points.length === 0) {
    return {
      points: [],
      startWeight: null,
      latestWeight: null,
      minWeight: null,
      maxWeight: null,
      deltaKg: null,
    };
  }

  const startWeight = points[0].weightKg;
  const latestWeight = points[points.length - 1].weightKg;
  const minWeight = Math.min(...points.map((p) => p.weightKg));
  const maxWeight = Math.max(...points.map((p) => p.weightKg));
  const deltaKg = Number((latestWeight - startWeight).toFixed(1));

  return {
    points,
    startWeight,
    latestWeight,
    minWeight,
    maxWeight,
    deltaKg,
  };
}

export interface MonthlyProgressReport {
  monthKey: string;
  monthLabel: string;
  sessionsCount: number;
  targetSessions: number;
  completionPct: number;
  totalSets: number;
  totalMinutes: number;
  totalVolumeKg: number;
  maxWeightKg: number;
  prevSessionsCount: number;
  sessionDelta: number;
  topMuscleGroup: MuscleGroup | null;
  weightStart: number | null;
  weightEnd: number | null;
  weightDeltaKg: number | null;
  muscleBreakdown: MuscleDistributionItem[];
  bestStrengthGain: {
    muscleGroup: MuscleGroup;
    fromKg: number;
    toKg: number;
    deltaKg: number;
  } | null;
}

function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) - 1;
  const py = Math.floor(totalMonths / 12);
  const pm = (totalMonths % 12) + 1;
  return `${py}-${String(pm).padStart(2, '0')}`;
}

export function buildMonthlyProgressReport(
  logs: WorkoutLogDoc[],
  weightLogs: WeightLogDoc[],
  monthKey: string,
  weeklyTarget: number
): MonthlyProgressReport {
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const monthLogs = logs.filter((l) => l.performedDate?.startsWith(monthKey));
  const prevLogs = logs.filter((l) => l.performedDate?.startsWith(prevMonthKey));

  const targetSessions = Math.max(1, weeklyTarget * 4);
  const sessionsCount = monthLogs.length;
  const completionPct = Math.min(
    100,
    Math.round((sessionsCount / targetSessions) * 100)
  );
  const totalSets = monthLogs.reduce(
    (sum, l) => sum + (Number(l.completedSets) || 0),
    0
  );
  const totalMinutes = monthLogs.reduce(
    (sum, l) => sum + (Number(l.durationMin) || 0),
    0
  );
  const totalVolumeKg = Math.round(
    monthLogs.reduce(
      (sum, l) =>
        sum + (Number(l.completedSets) || 0) * (Number(l.weightKg) || 0),
      0
    )
  );
  const maxWeightKg = monthLogs.reduce(
    (max, l) => Math.max(max, Number(l.weightKg) || 0),
    0
  );

  const dist = buildMuscleGroupDistribution(monthLogs);
  const topMuscleGroup = dist.items.length > 0 ? dist.items[0].group : null;

  const monthWeightPoints = weightLogs
    .filter((w) => w.recordedDate?.startsWith(monthKey))
    .sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));

  const weightStart =
    monthWeightPoints.length > 0 ? monthWeightPoints[0].weightKg : null;
  const weightEnd =
    monthWeightPoints.length > 0
      ? monthWeightPoints[monthWeightPoints.length - 1].weightKg
      : null;
  const weightDeltaKg =
    weightStart !== null && weightEnd !== null && monthWeightPoints.length >= 2
      ? Number((weightEnd - weightStart).toFixed(1))
      : null;

  // Ay içindeki kas grubu bazlı ağırlık artışı
  const byGroup = new Map<MuscleGroup, WorkoutLogDoc[]>();
  const sortedMonthLogs = [...monthLogs].sort((a, b) =>
    a.performedDate.localeCompare(b.performedDate)
  );
  for (const log of sortedMonthLogs) {
    if ((Number(log.weightKg) || 0) <= 0) continue;
    const g = inferMuscleGroup(log);
    const arr = byGroup.get(g) || [];
    arr.push(log);
    byGroup.set(g, arr);
  }

  let bestStrengthGain: MonthlyProgressReport['bestStrengthGain'] = null;
  for (const [group, items] of byGroup.entries()) {
    if (items.length < 2) continue;
    const fromKg = Number(items[0].weightKg);
    const toKg = Number(items[items.length - 1].weightKg);
    const delta = Number((toKg - fromKg).toFixed(1));
    if (
      !bestStrengthGain ||
      delta > bestStrengthGain.deltaKg
    ) {
      bestStrengthGain = { muscleGroup: group, fromKg, toKg, deltaKg: delta };
    }
  }

  return {
    monthKey,
    monthLabel: formatFullMonthLabel(monthKey),
    sessionsCount,
    targetSessions,
    completionPct,
    totalSets,
    totalMinutes,
    totalVolumeKg,
    maxWeightKg,
    prevSessionsCount: prevLogs.length,
    sessionDelta: sessionsCount - prevLogs.length,
    topMuscleGroup,
    weightStart,
    weightEnd,
    weightDeltaKg,
    muscleBreakdown: dist.items,
    bestStrengthGain,
  };
}

export function getRecentMonthKeys(todayStr: string, count: number = 6): string[] {
  const [curY, curM] = todayStr.split('-').map(Number);
  const keys: string[] = [];
  for (let i = 0; i < count; i++) {
    const totalMonths = curY * 12 + (curM - 1) - i;
    const y = Math.floor(totalMonths / 12);
    const m = (totalMonths % 12) + 1;
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return keys;
}

export function buildVolumeProgressionSeries(
  logs: WorkoutLogDoc[],
  muscleFilter: MuscleGroup | 'Tümü',
  rangeMonths: 1 | 3 | 6 | 0,
  todayStr: string,
  dateRange?: DateRangeFilterInput
): {
  points: VolumeProgressionPoint[];
  totalVolumeKg: number;
  avgSessionVolumeKg: number;
  peakSessionVolumeKg: number;
  deltaPct: number | null;
} {
  const bounds = resolveProgressDateBounds(rangeMonths, todayStr, dateRange);

  const filtered = logs
    .filter((log) => {
      if ((bounds.startDate || bounds.endDate) && !isDateWithinBounds(log.performedDate, bounds)) {
        return false;
      }
      if (muscleFilter !== 'Tümü' && inferMuscleGroup(log) !== muscleFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.performedDate !== b.performedDate) {
        return a.performedDate.localeCompare(b.performedDate);
      }
      return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0);
    });

  let cumulative = 0;
  const points: VolumeProgressionPoint[] = filtered.map((log) => {
    const sets = Math.max(0, Number(log.completedSets) || 0);
    const weight = Math.max(0, Number(log.weightKg) || 0);
    const sessionVolumeKg = Math.round(sets * weight);
    cumulative += sessionVolumeKg;
    return {
      dateLabel: formatShortDayMonth(log.performedDate),
      isoDate: log.performedDate,
      sessionVolumeKg,
      cumulativeVolumeKg: cumulative,
      completedSets: sets,
      routineTitle: log.routineTitle,
    };
  });

  if (points.length === 0) {
    return {
      points: [],
      totalVolumeKg: 0,
      avgSessionVolumeKg: 0,
      peakSessionVolumeKg: 0,
      deltaPct: null,
    };
  }

  const totalVolumeKg = cumulative;
  const avgSessionVolumeKg = Math.round(totalVolumeKg / points.length);
  const peakSessionVolumeKg = Math.max(
    ...points.map((p) => p.sessionVolumeKg)
  );

  let deltaPct: number | null = null;
  if (points.length >= 2) {
    const first = points[0].sessionVolumeKg;
    const last = points[points.length - 1].sessionVolumeKg;
    if (first > 0) {
      deltaPct = Math.round(((last - first) / first) * 100);
    }
  }

  return {
    points,
    totalVolumeKg,
    avgSessionVolumeKg,
    peakSessionVolumeKg,
    deltaPct,
  };
}

export function buildPersonalRecords(logs: WorkoutLogDoc[]): {
  records: PersonalRecordItem[];
  heaviestLift: PersonalRecordItem | null;
  highestVolumeSession: PersonalRecordItem | null;
} {
  const byTitle = new Map<
    string,
    {
      title: string;
      muscleGroup: string;
      maxWeightKg: number;
      maxVolumeKg: number;
      bestDate: string;
      sessionsCount: number;
    }
  >();

  for (const log of logs) {
    const cleanTitle = (log.routineTitle || 'Antrenman').trim();
    const key = cleanTitle.toLocaleLowerCase('tr');
    const weight = Math.max(0, Number(log.weightKg) || 0);
    const sets = Math.max(0, Number(log.completedSets) || 0);
    const volume = Math.round(weight * sets);
    const muscle = inferMuscleGroup(log);

    const existing = byTitle.get(key);
    if (!existing) {
      byTitle.set(key, {
        title: cleanTitle,
        muscleGroup: muscle,
        maxWeightKg: weight,
        maxVolumeKg: volume,
        bestDate: log.performedDate,
        sessionsCount: 1,
      });
    } else {
      existing.sessionsCount += 1;
      if (weight > existing.maxWeightKg) {
        existing.maxWeightKg = weight;
        existing.bestDate = log.performedDate;
      }
      if (volume > existing.maxVolumeKg) {
        existing.maxVolumeKg = volume;
      }
    }
  }

  const records: PersonalRecordItem[] = Array.from(byTitle.entries())
    .map(([key, val]) => ({
      id: key,
      ...val,
    }))
    .sort(
      (a, b) =>
        b.maxWeightKg - a.maxWeightKg || b.maxVolumeKg - a.maxVolumeKg
    );

  const heaviestLift =
    records.find((r) => r.maxWeightKg > 0) ?? records[0] ?? null;
  const highestVolumeSession =
    [...records].sort((a, b) => b.maxVolumeKg - a.maxVolumeKg)[0] ?? null;

  return {
    records: records.slice(0, 8),
    heaviestLift,
    highestVolumeSession,
  };
}

export interface BodyFatPoint {
  id: string;
  date: string;
  label: string;
  bodyFatPct: number;
}

export function buildBodyFatSeries(
  weightLogs: WeightLogDoc[],
  rangeMonths: 1 | 3 | 6 | 0,
  todayStr: string,
  dateRange?: DateRangeFilterInput
): {
  points: BodyFatPoint[];
  startPct: number | null;
  latestPct: number | null;
  deltaPct: number | null;
} {
  const bounds = resolveProgressDateBounds(rangeMonths, todayStr, dateRange);

  const points: BodyFatPoint[] = weightLogs
    .filter(
      (w) =>
        typeof w.bodyFatPct === 'number' &&
        Number.isFinite(w.bodyFatPct) &&
        (!(bounds.startDate || bounds.endDate) ||
          isDateWithinBounds(w.recordedDate, bounds))
    )
    .sort((a, b) => {
      if (a.recordedDate !== b.recordedDate) {
        return a.recordedDate.localeCompare(b.recordedDate);
      }
      return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0);
    })
    .map((w) => ({
      id: w.id,
      date: w.recordedDate,
      label: formatShortDayMonth(w.recordedDate),
      bodyFatPct: Number(w.bodyFatPct),
    }));

  if (points.length === 0) {
    return { points: [], startPct: null, latestPct: null, deltaPct: null };
  }

  const startPct = points[0].bodyFatPct;
  const latestPct = points[points.length - 1].bodyFatPct;
  const deltaPct = Number((latestPct - startPct).toFixed(1));

  return { points, startPct, latestPct, deltaPct };
}

export function classifyBmi(bmi: number): BmiCategory {
  if (bmi < 18.5) return 'Zayıf';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Fazla Kilolu';
  return 'Obez';
}

export function computeBmiStats(
  weightLogs: WeightLogDoc[],
  heightCm?: number | null,
  fallbackWeightKg?: number | null
): BodyCompositionStats {
  const sortedDesc = [...weightLogs].sort((a, b) => {
    if (a.recordedDate !== b.recordedDate) {
      return b.recordedDate.localeCompare(a.recordedDate);
    }
    return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
  });

  const latestWeightKg =
    sortedDesc.length > 0
      ? Number(sortedDesc[0].weightKg)
      : fallbackWeightKg && fallbackWeightKg > 0
        ? Number(fallbackWeightKg)
        : null;

  let bmi: number | null = null;
  let bmiCategory: BmiCategory | null = null;
  let healthyRangeLabel: string | null = null;

  if (
    latestWeightKg !== null &&
    heightCm &&
    heightCm >= 100 &&
    heightCm <= 250
  ) {
    const heightM = heightCm / 100;
    bmi = Number((latestWeightKg / (heightM * heightM)).toFixed(1));
    bmiCategory = classifyBmi(bmi);
    const minHealthy = Math.round(18.5 * heightM * heightM);
    const maxHealthy = Math.round(24.9 * heightM * heightM);
    healthyRangeLabel = `${minHealthy}–${maxHealthy} kg`;
  }

  const bodyFatLogs = sortedDesc.filter(
    (w) => typeof w.bodyFatPct === 'number' && Number.isFinite(w.bodyFatPct)
  );
  const latestBodyFatPct =
    bodyFatLogs.length > 0 ? Number(bodyFatLogs[0].bodyFatPct) : null;
  const bodyFatDeltaPct =
    bodyFatLogs.length >= 2
      ? Number(
          (
            Number(bodyFatLogs[0].bodyFatPct) -
            Number(bodyFatLogs[bodyFatLogs.length - 1].bodyFatPct)
          ).toFixed(1)
        )
      : null;

  const waistLogs = sortedDesc.filter(
    (w) => typeof w.waistCm === 'number' && Number.isFinite(w.waistCm)
  );
  const latestWaistCm =
    waistLogs.length > 0 ? Number(waistLogs[0].waistCm) : null;
  const waistDeltaCm =
    waistLogs.length >= 2
      ? Number(
          (
            Number(waistLogs[0].waistCm) -
            Number(waistLogs[waistLogs.length - 1].waistCm)
          ).toFixed(1)
        )
      : null;

  const chestLog = sortedDesc.find(
    (w) => typeof w.chestCm === 'number' && Number.isFinite(w.chestCm)
  );
  const armLog = sortedDesc.find(
    (w) => typeof w.armCm === 'number' && Number.isFinite(w.armCm)
  );

  return {
    bmi,
    bmiCategory,
    healthyRangeLabel,
    latestWeightKg,
    latestBodyFatPct,
    bodyFatDeltaPct,
    latestWaistCm,
    waistDeltaCm,
    latestChestCm: chestLog?.chestCm ? Number(chestLog.chestCm) : null,
    latestArmCm: armLog?.armCm ? Number(armLog.armCm) : null,
  };
}

export function computeWorkoutBadges(params: {
  logs: WorkoutLogDoc[];
  weightLogs: WeightLogDoc[];
  currentStreakWeeks: number;
  thisWeekCount: number;
  weeklyTarget: number;
}): WorkoutBadge[] {
  const { logs, weightLogs, currentStreakWeeks, thisWeekCount, weeklyTarget } =
    params;

  const totalSessions = logs.length;
  const totalVolumeKg = Math.round(
    logs.reduce(
      (sum, l) =>
        sum + (Number(l.completedSets) || 0) * (Number(l.weightKg) || 0),
      0
    )
  );
  const distinctMuscles = new Set(logs.map((l) => inferMuscleGroup(l))).size;
  const safeTarget = Math.max(1, weeklyTarget);

  return [
    {
      id: 'first-session',
      title: 'İlk Adım',
      description: 'İlk antrenman kaydını tamamla.',
      tier: 'bronz',
      earned: totalSessions >= 1,
      progressCurrent: Math.min(1, totalSessions),
      progressTarget: 1,
    },
    {
      id: 'weekly-goal',
      title: 'Haftalık Hedef',
      description: `Bu hafta ${safeTarget} gün hedefini tuttur.`,
      tier: 'gumus',
      earned: thisWeekCount >= safeTarget,
      progressCurrent: Math.min(safeTarget, thisWeekCount),
      progressTarget: safeTarget,
    },
    {
      id: 'streak-4w',
      title: 'İstikrarlı Seri',
      description: '4 hafta kesintisiz hedefine ulaş.',
      tier: 'altin',
      earned: currentStreakWeeks >= 4,
      progressCurrent: Math.min(4, currentStreakWeeks),
      progressTarget: 4,
    },
    {
      id: 'volume-10t',
      title: '10 Ton Hacim',
      description: 'Toplam 10.000 kg antrenman hacmine ulaş.',
      tier: 'altin',
      earned: totalVolumeKg >= 10000,
      progressCurrent: Math.min(10000, totalVolumeKg),
      progressTarget: 10000,
    },
    {
      id: 'balanced-4m',
      title: 'Dengeli Gelişim',
      description: 'En az 4 farklı kas grubunu çalıştır.',
      tier: 'gumus',
      earned: distinctMuscles >= 4,
      progressCurrent: Math.min(4, distinctMuscles),
      progressTarget: 4,
    },
    {
      id: 'body-tracker',
      title: 'Ölçüm Disiplini',
      description: 'En az 3 vücut ölçüm/kilo kaydı ekle.',
      tier: 'bronz',
      earned: weightLogs.length >= 3,
      progressCurrent: Math.min(3, weightLogs.length),
      progressTarget: 3,
    },
  ];
}

