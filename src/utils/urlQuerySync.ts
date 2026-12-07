import { EQUIPMENT_LIST } from '../data/equipment';
import { getLocalizedEquipmentItem } from '../data/equipmentLocalized';
import type {
  EquipmentItem,
  ExploreRoutineDoc,
  GoalId,
  MuscleRegionId,
} from '../types/fitness';
import type {
  CategoryFilter,
  DurationFilter,
  ExploreGoalFilter,
  SortOption,
} from './exploreHelpers';

export type MuscleFilter =
  | 'Tümü'
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders-arms'
  | 'core-cardio';

export const MUSCLE_FILTER_CHIPS: {
  id: MuscleFilter;
  i18nKey: string;
  defaultLabel: string;
}[] = [
  { id: 'Tümü', i18nKey: 'common.all', defaultLabel: 'Tümü' },
  { id: 'chest', i18nKey: 'musclesFilter.chest', defaultLabel: 'Göğüs' },
  { id: 'back', i18nKey: 'musclesFilter.back', defaultLabel: 'Sırt' },
  { id: 'legs', i18nKey: 'musclesFilter.legs', defaultLabel: 'Bacak' },
  {
    id: 'shoulders-arms',
    i18nKey: 'musclesFilter.shouldersArms',
    defaultLabel: 'Omuz & Kol',
  },
  {
    id: 'core-cardio',
    i18nKey: 'musclesFilter.coreCardio',
    defaultLabel: 'Core & Kardiyo',
  },
];

const VALID_GOALS: readonly GoalId[] = [
  'baslangic',
  'kilo-verme',
  'kas-gelistirme',
  'form-koruma',
];
const VALID_CATEGORIES: readonly CategoryFilter[] = [
  'Tümü',
  'Isınma',
  'Kardiyo',
  'Kuvvet',
  'Esneklik',
];
const VALID_DURATIONS: readonly DurationFilter[] = [
  'Tümü',
  'short',
  'medium',
  'long',
];
const VALID_SORTS: readonly SortOption[] = [
  'newest',
  'most-liked',
  'top-rated',
  'shortest-duration',
];

const MUSCLE_REGIONS_BY_FILTER: Record<
  Exclude<MuscleFilter, 'Tümü'>,
  { primary: MuscleRegionId[]; secondary: MuscleRegionId[]; keywords: string[] }
> = {
  chest: {
    primary: ['chest'],
    secondary: [],
    keywords: ['göğüs', 'gogus', 'chest', 'pektoral', 'pectoral', 'bench', 'fly', 'cable crossover'],
  },
  back: {
    primary: ['lats', 'upper-back', 'lower-back'],
    secondary: [],
    keywords: ['sırt', 'sirt', 'back', 'lat', 'pulldown', 'row', 'kürek', 'kurek', 'barfiks'],
  },
  legs: {
    primary: ['quads', 'hamstrings', 'glutes', 'calves'],
    secondary: [],
    keywords: ['bacak', 'leg', 'kalça', 'kalca', 'glute', 'quad', 'hamstring', 'calf', 'squat', 'lunge'],
  },
  'shoulders-arms': {
    primary: ['shoulders', 'biceps', 'triceps'],
    secondary: ['shoulders', 'biceps', 'triceps'],
    keywords: ['omuz', 'shoulder', 'deltoid', 'kol', 'arm', 'biceps', 'triceps', 'curl'],
  },
  'core-cardio': {
    primary: ['core', 'cardio'],
    secondary: ['cardio'],
    keywords: ['karın', 'karin', 'core', 'plank', 'kardiyo', 'cardio', 'koşu', 'kosu', 'hiit', 'treadmill', 'ergometre'],
  },
};

export function normalizeGoalParam(raw: string | null): GoalId | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return (VALID_GOALS as readonly string[]).includes(trimmed)
    ? (trimmed as GoalId)
    : null;
}

export function normalizeMuscleParam(raw: string | null): MuscleFilter {
  if (!raw) return 'Tümü';
  const normalized = raw.trim().toLocaleLowerCase('tr-TR');
  if (!normalized || normalized === 'tümü' || normalized === 'tumu' || normalized === 'all') {
    return 'Tümü';
  }
  if (normalized === 'chest' || normalized === 'göğüs' || normalized === 'gogus') {
    return 'chest';
  }
  if (
    normalized === 'back' ||
    normalized === 'sırt' ||
    normalized === 'sirt' ||
    normalized === 'lats' ||
    normalized === 'upper-back' ||
    normalized === 'lower-back'
  ) {
    return 'back';
  }
  if (
    normalized === 'legs' ||
    normalized === 'bacak' ||
    normalized === 'quads' ||
    normalized === 'hamstrings' ||
    normalized === 'glutes' ||
    normalized === 'calves'
  ) {
    return 'legs';
  }
  if (
    normalized === 'shoulders-arms' ||
    normalized === 'shoulders' ||
    normalized === 'biceps' ||
    normalized === 'triceps' ||
    normalized === 'omuz' ||
    normalized === 'kol'
  ) {
    return 'shoulders-arms';
  }
  if (
    normalized === 'core-cardio' ||
    normalized === 'core' ||
    normalized === 'cardio' ||
    normalized === 'karın' ||
    normalized === 'karin' ||
    normalized === 'kardiyo'
  ) {
    return 'core-cardio';
  }
  return 'Tümü';
}

export function matchesEquipmentMuscleFilter(
  item: EquipmentItem,
  muscle: MuscleFilter
): boolean {
  if (muscle === 'Tümü') return true;
  const spec = MUSCLE_REGIONS_BY_FILTER[muscle];
  const primaryHit = item.muscleActivation.primary.some((m) =>
    spec.primary.includes(m)
  );
  if (primaryHit) return true;
  if (spec.secondary.length > 0) {
    return item.muscleActivation.secondary.some((m) =>
      spec.secondary.includes(m)
    );
  }
  return false;
}

export function matchesEquipmentSearchQuery(
  canonicalItem: EquipmentItem,
  queryText: string
): boolean {
  const normalized = queryText.trim().toLocaleLowerCase('tr-TR');
  if (!normalized) return true;

  const enItem = getLocalizedEquipmentItem(canonicalItem, 'en');
  const haystack = [
    canonicalItem.name,
    canonicalItem.zone,
    canonicalItem.targetMuscle,
    ...canonicalItem.muscleActivation.primaryLabels,
    ...canonicalItem.muscleActivation.secondaryLabels,
    enItem.name,
    enItem.zone,
    enItem.targetMuscle,
    ...enItem.muscleActivation.primaryLabels,
    ...enItem.muscleActivation.secondaryLabels,
  ]
    .join(' ')
    .toLocaleLowerCase('tr-TR');

  return haystack.includes(normalized);
}

export function matchesRoutineMuscleFilter(
  routine: ExploreRoutineDoc,
  muscle: MuscleFilter
): boolean {
  if (muscle === 'Tümü') return true;
  const spec = MUSCLE_REGIONS_BY_FILTER[muscle];

  const equipmentMatches = (routine.equipments || []).some((eqName) => {
    const lowerEq = eqName.trim().toLocaleLowerCase('tr-TR');
    if (!lowerEq) return false;
    const matchedStation = EQUIPMENT_LIST.find((station) => {
      const stationLower = station.name.toLocaleLowerCase('tr-TR');
      return (
        stationLower === lowerEq ||
        stationLower.includes(lowerEq) ||
        lowerEq.includes(stationLower) ||
        station.id.toLowerCase() === lowerEq
      );
    });
    if (matchedStation) {
      return matchesEquipmentMuscleFilter(matchedStation, muscle);
    }
    return spec.keywords.some((kw) => lowerEq.includes(kw));
  });

  if (equipmentMatches) return true;

  const text = `${routine.title} ${(routine.steps || []).join(' ')} ${routine.category}`.toLocaleLowerCase(
    'tr-TR'
  );
  return spec.keywords.some((kw) => text.includes(kw));
}

export interface ExploreQueryState {
  q: string;
  category: CategoryFilter;
  goal: ExploreGoalFilter;
  muscle: MuscleFilter;
  duration: DurationFilter;
  equipment: string;
  following: boolean;
  sort: SortOption;
}

export const DEFAULT_EXPLORE_QUERY_STATE: ExploreQueryState = {
  q: '',
  category: 'Tümü',
  goal: 'Tümü',
  muscle: 'Tümü',
  duration: 'Tümü',
  equipment: 'Tümü',
  following: false,
  sort: 'newest',
};

export function parseExploreSearchParams(
  params: URLSearchParams
): ExploreQueryState {
  const q = params.get('q') ?? '';

  const rawCategory = params.get('category')?.trim();
  const category: CategoryFilter =
    rawCategory && (VALID_CATEGORIES as readonly string[]).includes(rawCategory)
      ? (rawCategory as CategoryFilter)
      : 'Tümü';

  const normalizedGoal = normalizeGoalParam(params.get('goal'));
  const goal: ExploreGoalFilter = normalizedGoal ?? 'Tümü';

  const muscle = normalizeMuscleParam(params.get('muscle'));

  const rawDuration = params.get('duration')?.trim();
  const duration: DurationFilter =
    rawDuration && (VALID_DURATIONS as readonly string[]).includes(rawDuration)
      ? (rawDuration as DurationFilter)
      : 'Tümü';

  const rawEquipment = params.get('equipment')?.trim();
  const equipment = rawEquipment && rawEquipment !== 'Tümü' ? rawEquipment : 'Tümü';

  const rawFollowing = params.get('following')?.trim();
  const following = rawFollowing === '1' || rawFollowing === 'true';

  const rawSort = params.get('sort')?.trim();
  const sort: SortOption =
    rawSort && (VALID_SORTS as readonly string[]).includes(rawSort)
      ? (rawSort as SortOption)
      : 'newest';

  return {
    q,
    category,
    goal,
    muscle,
    duration,
    equipment,
    following,
    sort,
  };
}

export function buildExploreSearchParams(
  state: ExploreQueryState
): URLSearchParams {
  const next = new URLSearchParams();
  if (state.q.trim()) next.set('q', state.q.trim());
  if (state.goal !== 'Tümü') next.set('goal', state.goal);
  if (state.muscle !== 'Tümü') next.set('muscle', state.muscle);
  if (state.category !== 'Tümü') next.set('category', state.category);
  if (state.duration !== 'Tümü') next.set('duration', state.duration);
  if (state.equipment !== 'Tümü' && state.equipment.trim()) {
    next.set('equipment', state.equipment.trim());
  }
  if (state.following) next.set('following', '1');
  if (state.sort !== 'newest') next.set('sort', state.sort);
  return next;
}

export interface EquipmentQueryState {
  goal: GoalId | null;
  muscle: MuscleFilter;
  q: string;
  equipmentId: string | null;
}

export function parseEquipmentSearchParams(
  params: URLSearchParams
): EquipmentQueryState {
  const goal = normalizeGoalParam(params.get('goal'));
  const muscle = normalizeMuscleParam(params.get('muscle'));
  const q = params.get('q') ?? '';
  const rawEqId = params.get('equipment')?.trim() || null;
  const equipmentId =
    rawEqId && EQUIPMENT_LIST.some((item) => item.id === rawEqId)
      ? rawEqId
      : null;

  return {
    goal,
    muscle,
    q,
    equipmentId,
  };
}

export function buildEquipmentSearchParams(
  state: EquipmentQueryState
): URLSearchParams {
  const next = new URLSearchParams();
  if (state.goal) next.set('goal', state.goal);
  if (state.muscle !== 'Tümü') next.set('muscle', state.muscle);
  if (state.q.trim()) next.set('q', state.q.trim());
  if (state.equipmentId) next.set('equipment', state.equipmentId);
  return next;
}
