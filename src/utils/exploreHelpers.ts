import type React from 'react';
import {
  Dumbbell,
  Flame,
  HeartPulse,
  Layers,
  Sparkles,
} from 'lucide-react';
import type {
  CommunityStatsDoc,
  ExploreRoutineDoc,
  GoalId,
  RoutineCategory,
} from '../types/fitness';

export type CategoryFilter = 'Tümü' | RoutineCategory;
export type ExploreGoalFilter = 'Tümü' | GoalId;
export type DurationFilter = 'Tümü' | 'short' | 'medium' | 'long';
export type SortOption =
  | 'newest'
  | 'most-liked'
  | 'top-rated'
  | 'shortest-duration';

export const CATEGORY_CHIPS: {
  id: CategoryFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Tümü', label: 'Tümü', icon: Layers },
  { id: 'Isınma', label: 'Isınma', icon: Flame },
  { id: 'Kardiyo', label: 'Kardiyo', icon: HeartPulse },
  { id: 'Kuvvet', label: 'Kuvvet', icon: Dumbbell },
  { id: 'Esneklik', label: 'Esneklik', icon: Sparkles },
];

export const GOAL_FILTER_CHIPS: {
  id: ExploreGoalFilter;
  label: string;
}[] = [
  { id: 'Tümü', label: 'Tüm Hedefler' },
  { id: 'kas-gelistirme', label: 'Hipertrofi' },
  { id: 'kilo-verme', label: 'Yağ Yakımı' },
  { id: 'form-koruma', label: 'Mobilite' },
  { id: 'baslangic', label: 'Başlangıç' },
];

export const GOAL_BADGE_LABELS: Record<GoalId, string> = {
  'kas-gelistirme': 'Hipertrofi',
  'kilo-verme': 'Yağ Yakımı',
  'form-koruma': 'Mobilite',
  baslangic: 'Başlangıç',
};

export const DURATION_FILTER_CHIPS: {
  id: DurationFilter;
  label: string;
}[] = [
  { id: 'Tümü', label: 'Tüm Süreler' },
  { id: 'short', label: '≤ 30 dk' },
  { id: 'medium', label: '31–60 dk' },
  { id: 'long', label: '60+ dk' },
];

export const CATEGORY_ICON_MAP: Record<
  RoutineCategory,
  React.ComponentType<{ className?: string }>
> = {
  Isınma: Flame,
  Kardiyo: HeartPulse,
  Kuvvet: Dumbbell,
  Esneklik: Sparkles,
};

/**
 * Antrenmanın hedefini (goal) açık alan varsa doğrudan, eski kayıtlar için kategori ve içerik ipuçlarından çıkarır.
 */
export function inferRoutineGoal(routine: ExploreRoutineDoc): GoalId {
  if (
    routine.goal &&
    (routine.goal === 'baslangic' ||
      routine.goal === 'kilo-verme' ||
      routine.goal === 'kas-gelistirme' ||
      routine.goal === 'form-koruma')
  ) {
    return routine.goal;
  }

  const haystack = `${routine.title} ${(routine.steps || []).join(' ')}`.toLocaleLowerCase(
    'tr-TR'
  );

  if (
    haystack.includes('başlangıç') ||
    haystack.includes('baslangic') ||
    haystack.includes('adaptasyon') ||
    haystack.includes('ilk adım')
  ) {
    return 'baslangic';
  }

  if (
    haystack.includes('yağ') ||
    haystack.includes('yag') ||
    haystack.includes('kilo') ||
    haystack.includes('hiit') ||
    routine.category === 'Kardiyo'
  ) {
    return 'kilo-verme';
  }

  if (
    haystack.includes('mobilite') ||
    haystack.includes('esneklik') ||
    haystack.includes('postür') ||
    routine.category === 'Esneklik' ||
    routine.category === 'Isınma'
  ) {
    return 'form-koruma';
  }

  return 'kas-gelistirme';
}

export function matchesDurationFilter(
  durationMin: number,
  filter: DurationFilter
): boolean {
  if (filter === 'Tümü') return true;
  if (filter === 'short') return durationMin <= 30;
  if (filter === 'medium') return durationMin > 30 && durationMin <= 60;
  return durationMin > 60;
}

/**
 * Paylaşan adını gizlilik kurallarına uygun olarak ("Ayşe K." formatında) döndürür.
 * E-posta adresi veya @ uzantısı kesinlikle gösterilmez.
 */
export function formatPrivacyAuthorName(rawName?: string): string {
  if (!rawName) return 'Üye';

  const withoutDomain = rawName.split('@')[0] || '';
  const cleaned = withoutDomain
    .replace(/[._\-0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'Üye';

  const parts = cleaned.split(' ').filter(Boolean);
  const capitalize = (word: string) =>
    word.charAt(0).toLocaleUpperCase('tr-TR') +
    word.slice(1).toLocaleLowerCase('tr-TR');

  if (parts.length >= 2) {
    const firstName = capitalize(parts[0]);
    const lastInitial = parts[parts.length - 1]
      .charAt(0)
      .toLocaleUpperCase('tr-TR');
    return `${firstName} ${lastInitial}.`;
  }

  return capitalize(parts[0]);
}

export function computeAverageRating(
  ratingSum?: number,
  ratingCount?: number
): { average: number; count: number } {
  const count = typeof ratingCount === 'number' && ratingCount > 0 ? ratingCount : 0;
  const sum = typeof ratingSum === 'number' && ratingSum > 0 ? ratingSum : 0;
  if (count === 0) {
    return { average: 0, count: 0 };
  }
  return {
    average: Number((sum / count).toFixed(1)),
    count,
  };
}

export interface CommunityLeaderboardEntry {
  userId: string;
  displayName: string;
  followersCount: number;
  weeklyScore: number;
  weeklySessions: number;
  publishedRoutinesCount: number;
  totalLikes: number;
  avgRating: number;
}

export function buildWeeklyCommunityLeaderboard(params: {
  statsDocs: CommunityStatsDoc[];
  publishedRoutines: ExploreRoutineDoc[];
  maxItems?: number;
}): CommunityLeaderboardEntry[] {
  const map = new Map<string, CommunityLeaderboardEntry>();

  for (const stat of params.statsDocs) {
    if (!stat.userId) continue;
    map.set(stat.userId, {
      userId: stat.userId,
      displayName: formatPrivacyAuthorName(stat.displayName),
      followersCount: Math.max(0, Number(stat.followersCount) || 0),
      weeklyScore: Math.max(0, Number(stat.weeklyScore) || 0),
      weeklySessions: Math.max(0, Number(stat.weeklySessions) || 0),
      publishedRoutinesCount: Math.max(0, Number(stat.publishedRoutinesCount) || 0),
      totalLikes: Math.max(0, Number(stat.totalLikes) || 0),
      avgRating: 0,
    });
  }

  const ratingAgg = new Map<string, { sum: number; count: number; routines: number; likes: number; name: string }>();
  for (const r of params.publishedRoutines) {
    if (!r.userId) continue;
    const prev = ratingAgg.get(r.userId) || {
      sum: 0,
      count: 0,
      routines: 0,
      likes: 0,
      name: formatPrivacyAuthorName(r.authorName),
    };
    prev.routines += 1;
    prev.likes += Number(r.likesCount) || 0;
    prev.sum += Number(r.ratingSum) || 0;
    prev.count += Number(r.ratingCount) || 0;
    ratingAgg.set(r.userId, prev);
  }

  for (const [uid, agg] of ratingAgg.entries()) {
    const existing = map.get(uid);
    const avg = agg.count > 0 ? Number((agg.sum / agg.count).toFixed(1)) : 0;
    const routineDerivedScore =
      agg.routines * 20 + agg.likes * 5 + Math.round(avg * 10);

    if (existing) {
      existing.publishedRoutinesCount = Math.max(
        existing.publishedRoutinesCount,
        agg.routines
      );
      existing.totalLikes = Math.max(existing.totalLikes, agg.likes);
      existing.avgRating = avg;
      existing.weeklyScore = Math.max(existing.weeklyScore, routineDerivedScore);
    } else {
      map.set(uid, {
        userId: uid,
        displayName: agg.name,
        followersCount: 0,
        weeklyScore: routineDerivedScore,
        weeklySessions: 0,
        publishedRoutinesCount: agg.routines,
        totalLikes: agg.likes,
        avgRating: avg,
      });
    }
  }

  return Array.from(map.values())
    .filter((entry) => entry.weeklyScore > 0 || entry.publishedRoutinesCount > 0 || entry.followersCount > 0)
    .sort(
      (a, b) =>
        b.weeklyScore - a.weeklyScore ||
        b.totalLikes - a.totalLikes ||
        b.followersCount - a.followersCount
    )
    .slice(0, params.maxItems ?? 8);
}

