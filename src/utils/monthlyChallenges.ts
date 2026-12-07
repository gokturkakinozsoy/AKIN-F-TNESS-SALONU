import type {
  ChallengeBadgeTier,
  ChallengeMetricType,
  ChallengeParticipantDoc,
  GymCheckInDoc,
  MonthlyChallengeDoc,
  WorkoutLogDoc,
} from '../types/fitness';
import { getTurkeyDateStr, parseDateParts } from './membershipHelpers';

export interface CuratedChallengeTemplate {
  suffix: 'days12' | 'volume10t' | 'sessions8' | 'minutes450';
  metricType: ChallengeMetricType;
  targetValue: number;
  unitLabel: string;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  defaultDescription: string;
  badgeId: string;
  badgeTitleKey: string;
  defaultBadgeTitle: string;
  badgeTier: ChallengeBadgeTier;
}

export const CURATED_CHALLENGE_TEMPLATES: CuratedChallengeTemplate[] = [
  {
    suffix: 'days12',
    metricType: 'gym_days',
    targetValue: 12,
    unitLabel: 'gün',
    titleKey: 'challenges.templates.days12.title',
    defaultTitle: 'Bu Ay 12 Gün Salona Gel',
    descriptionKey: 'challenges.templates.days12.desc',
    defaultDescription:
      'Ay boyunca QR giriş veya antrenman kaydı ile en az 12 farklı günde salona devam et.',
    badgeId: 'iron_consistency',
    badgeTitleKey: 'challenges.templates.days12.badge',
    defaultBadgeTitle: 'Demir Devamlılık Rozeti',
    badgeTier: 'altin',
  },
  {
    suffix: 'volume10t',
    metricType: 'volume_kg',
    targetValue: 10000,
    unitLabel: 'kg',
    titleKey: 'challenges.templates.volume10t.title',
    defaultTitle: 'Toplam 10 Ton Hacim',
    descriptionKey: 'challenges.templates.volume10t.desc',
    defaultDescription:
      'Ay içindeki tüm kuvvet setlerinin toplam yükünü 10.000 kg barajının üzerine çıkar.',
    badgeId: 'ten_ton_club',
    badgeTitleKey: 'challenges.templates.volume10t.badge',
    defaultBadgeTitle: '10 Ton Kulübü Rozeti',
    badgeTier: 'altin',
  },
  {
    suffix: 'sessions8',
    metricType: 'workout_sessions',
    targetValue: 8,
    unitLabel: 'seans',
    titleKey: 'challenges.templates.sessions8.title',
    defaultTitle: 'Aylık 8 Kuvvet Seansı',
    descriptionKey: 'challenges.templates.sessions8.desc',
    defaultDescription:
      'Ay bitmeden en az 8 antrenman seansını tamamlayıp istikrarını kanıtla.',
    badgeId: 'steel_streak',
    badgeTitleKey: 'challenges.templates.sessions8.badge',
    defaultBadgeTitle: 'Çelik Seri Rozeti',
    badgeTier: 'gumus',
  },
  {
    suffix: 'minutes450',
    metricType: 'active_minutes',
    targetValue: 450,
    unitLabel: 'dk',
    titleKey: 'challenges.templates.minutes450.title',
    defaultTitle: '450 Dakika Aktif Hareket',
    descriptionKey: 'challenges.templates.minutes450.desc',
    defaultDescription:
      'Kardiyo ve kuvvet antrenmanlarında ay toplamında 450 aktif dakikaya ulaş.',
    badgeId: 'conditioning_engine',
    badgeTitleKey: 'challenges.templates.minutes450.badge',
    defaultBadgeTitle: 'Kondisyon Motoru Rozeti',
    badgeTier: 'bronz',
  },
];

const CURATED_ORDER_INDEX = new Map<string, number>(
  CURATED_CHALLENGE_TEMPLATES.map((item, index) => [item.suffix, index])
);

export function getCurrentMonthKey(todayStr: string = getTurkeyDateStr()): string {
  return todayStr.slice(0, 7);
}

export function getRemainingDaysInMonth(todayStr: string = getTurkeyDateStr()): number {
  const { year, month, day } = parseDateParts(todayStr);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.max(0, lastDay - day);
}

export function formatChallengeMonthLabel(
  monthKey: string,
  locale: string = 'tr-TR'
): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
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

export function buildCuratedChallengeId(
  monthKey: string,
  suffix: CuratedChallengeTemplate['suffix']
): string {
  return `${monthKey}_${suffix}`;
}

export function isCuratedChallengeId(challengeId: string): boolean {
  return /^[0-9]{4}-[0-9]{2}_(days12|volume10t|sessions8|minutes450)$/.test(
    challengeId
  );
}

export function buildDefaultMonthlyChallenges(
  monthKey: string = getCurrentMonthKey()
): MonthlyChallengeDoc[] {
  return CURATED_CHALLENGE_TEMPLATES.map((tpl) => {
    const challengeId = buildCuratedChallengeId(monthKey, tpl.suffix);
    return {
      id: challengeId,
      challengeId,
      monthKey,
      title: tpl.defaultTitle,
      description: tpl.defaultDescription,
      metricType: tpl.metricType,
      targetValue: tpl.targetValue,
      unitLabel: tpl.unitLabel,
      badgeId: tpl.badgeId,
      badgeTitle: tpl.defaultBadgeTitle,
      badgeTier: tpl.badgeTier,
      participantsCount: 0,
      completedCount: 0,
      isActive: true,
      createdBy: 'system',
    };
  });
}

export function mergeMonthlyChallenges(
  remoteChallenges: MonthlyChallengeDoc[],
  monthKey: string = getCurrentMonthKey()
): MonthlyChallengeDoc[] {
  const byId = new Map<string, MonthlyChallengeDoc>();
  for (const def of buildDefaultMonthlyChallenges(monthKey)) {
    byId.set(def.challengeId, def);
  }

  for (const remote of remoteChallenges) {
    if (!remote.isActive) continue;
    if (remote.monthKey !== monthKey) continue;
    const id = remote.challengeId || remote.id;
    if (!id) continue;
    const existing = byId.get(id);
    byId.set(id, {
      ...(existing || {}),
      ...remote,
      id,
      challengeId: id,
    });
  }

  return Array.from(byId.values()).sort((a, b) => {
    const suffixA = a.challengeId.split('_')[1] || '';
    const suffixB = b.challengeId.split('_')[1] || '';
    const orderA = CURATED_ORDER_INDEX.get(suffixA) ?? 99;
    const orderB = CURATED_ORDER_INDEX.get(suffixB) ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return (b.participantsCount || 0) - (a.participantsCount || 0);
  });
}

export function extractLogVolumeKg(log: WorkoutLogDoc): number {
  const noteText = typeof log.notes === 'string' ? log.notes : '';
  const match = noteText.match(/(?:Hacim|Volume)\s*:\s*([\d.,]+)\s*kg/i);
  if (match && match[1]) {
    const rawNum = match[1].trim();
    const cleaned = /^\d{1,3}([.,]\d{3})+$/.test(rawNum)
      ? rawNum.replace(/[.,]/g, '')
      : rawNum.replace(/,/g, '.');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.round(parsed);
    }
  }

  const sets = Math.max(0, Number(log.completedSets) || 0);
  const weight = Math.max(0, Number(log.weightKg) || 0);
  return Math.round(sets * weight);
}

export function computeUserChallengeMetricValue(
  metricType: ChallengeMetricType,
  monthKey: string,
  logs: WorkoutLogDoc[],
  checkIns: GymCheckInDoc[]
): number {
  const monthLogs = logs.filter((l) => l.performedDate?.startsWith(monthKey));

  if (metricType === 'gym_days') {
    const uniqueDays = new Set<string>();
    for (const ci of checkIns) {
      if (ci.checkInDate && ci.checkInDate.startsWith(monthKey)) {
        uniqueDays.add(ci.checkInDate);
      }
    }
    for (const log of monthLogs) {
      if (log.performedDate && log.performedDate.startsWith(monthKey)) {
        uniqueDays.add(log.performedDate);
      }
    }
    return uniqueDays.size;
  }

  if (metricType === 'volume_kg') {
    return monthLogs.reduce((sum, l) => sum + extractLogVolumeKg(l), 0);
  }

  if (metricType === 'workout_sessions') {
    return monthLogs.length;
  }

  // active_minutes
  return monthLogs.reduce(
    (sum, l) => sum + Math.max(0, Math.round(Number(l.durationMin) || 0)),
    0
  );
}

export function computeChallengeProgress(
  targetValue: number,
  currentValue: number
): {
  currentValue: number;
  progressPct: number;
  isCompleted: boolean;
} {
  const safeTarget = Math.max(1, Number(targetValue) || 1);
  const safeCurrent = Math.max(0, Math.round(Number(currentValue) || 0));
  const progressPct = Math.min(
    100,
    Math.round((safeCurrent / safeTarget) * 100)
  );
  return {
    currentValue: safeCurrent,
    progressPct,
    isCompleted: safeCurrent >= safeTarget,
  };
}

export function sortChallengeParticipants(
  participants: ChallengeParticipantDoc[]
): ChallengeParticipantDoc[] {
  return [...participants].sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) {
      return a.isCompleted ? -1 : 1;
    }
    if (b.progressPct !== a.progressPct) {
      return b.progressPct - a.progressPct;
    }
    if (b.currentValue !== a.currentValue) {
      return b.currentValue - a.currentValue;
    }
    if (b.cheersCount !== a.cheersCount) {
      return b.cheersCount - a.cheersCount;
    }
    return (a.displayName || '').localeCompare(b.displayName || '', 'tr-TR');
  });
}

export function getChallengeTemplateMeta(
  challengeId: string
): CuratedChallengeTemplate | undefined {
  return CURATED_CHALLENGE_TEMPLATES.find((tpl) =>
    challengeId.endsWith(`_${tpl.suffix}`)
  );
}

export function formatChallengeMetricValue(
  value: number,
  metricType: ChallengeMetricType,
  unitLabel: string,
  locale: string = 'tr-TR'
): string {
  const safe = Math.max(0, Math.round(value));
  try {
    return `${safe.toLocaleString(locale)} ${unitLabel}`;
  } catch {
    return `${safe} ${unitLabel}`;
  }
}
