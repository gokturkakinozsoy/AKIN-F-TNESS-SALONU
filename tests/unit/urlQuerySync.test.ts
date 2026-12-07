import { describe, expect, it } from 'vitest';
import { EQUIPMENT_LIST } from '../../src/data/equipment';
import type { ExploreRoutineDoc } from '../../src/types/fitness';
import {
  buildEquipmentSearchParams,
  buildExploreSearchParams,
  DEFAULT_EXPLORE_QUERY_STATE,
  matchesEquipmentMuscleFilter,
  matchesEquipmentSearchQuery,
  matchesRoutineMuscleFilter,
  normalizeGoalParam,
  normalizeMuscleParam,
  parseEquipmentSearchParams,
  parseExploreSearchParams,
} from '../../src/utils/urlQuerySync';

describe('URL Query Synchronization Helpers (Explore & Equipment Guide)', () => {
  it('normalizes goal and muscle aliases safely and falls back on invalid inputs', () => {
    expect(normalizeGoalParam('kas-gelistirme')).toBe('kas-gelistirme');
    expect(normalizeGoalParam('gecersiz-hedef')).toBeNull();

    expect(normalizeMuscleParam('chest')).toBe('chest');
    expect(normalizeMuscleParam('Göğüs')).toBe('chest');
    expect(normalizeMuscleParam('lats')).toBe('back');
    expect(normalizeMuscleParam('quads')).toBe('legs');
    expect(normalizeMuscleParam('shoulders')).toBe('shoulders-arms');
    expect(normalizeMuscleParam('cardio')).toBe('core-cardio');
    expect(normalizeMuscleParam('unknown-muscle')).toBe('Tümü');
  });

  it('parses and serializes Explore query params cleanly without default noise', () => {
    const cleanParams = buildExploreSearchParams(DEFAULT_EXPLORE_QUERY_STATE);
    expect(cleanParams.toString()).toBe('');

    const serialized = buildExploreSearchParams({
      q: '  bench press ',
      category: 'Kuvvet',
      goal: 'kas-gelistirme',
      muscle: 'chest',
      duration: 'medium',
      equipment: 'Biyomekanik Chest Press Makinesi',
      following: true,
      sort: 'most-liked',
    });

    const parsed = parseExploreSearchParams(serialized);
    expect(parsed).toEqual({
      q: 'bench press',
      category: 'Kuvvet',
      goal: 'kas-gelistirme',
      muscle: 'chest',
      duration: 'medium',
      equipment: 'Biyomekanik Chest Press Makinesi',
      following: true,
      sort: 'most-liked',
    });

    const invalidParsed = parseExploreSearchParams(
      new URLSearchParams('goal=nope&category=invalid&sort=wrong&muscle=bad')
    );
    expect(invalidParsed).toEqual(DEFAULT_EXPLORE_QUERY_STATE);
  });

  it('parses and serializes Equipment Guide query params and ignores unknown equipment ids', () => {
    const serialized = buildEquipmentSearchParams({
      goal: 'kilo-verme',
      muscle: 'back',
      q: 'kürek',
      equipmentId: 'water-rower',
    });
    expect(serialized.toString()).toContain('goal=kilo-verme');
    expect(serialized.toString()).toContain('muscle=back');
    expect(serialized.toString()).toContain('equipment=water-rower');

    const parsed = parseEquipmentSearchParams(serialized);
    expect(parsed).toEqual({
      goal: 'kilo-verme',
      muscle: 'back',
      q: 'kürek',
      equipmentId: 'water-rower',
    });

    const badEq = parseEquipmentSearchParams(
      new URLSearchParams('goal=baslangic&equipment=nonexistent-id&muscle=lats')
    );
    expect(badEq.goal).toBe('baslangic');
    expect(badEq.muscle).toBe('back');
    expect(badEq.equipmentId).toBeNull();
  });

  it('filters equipment items and explore routines by muscle group and bilingual search query', () => {
    const latPulldown = EQUIPMENT_LIST.find((e) => e.id === 'lat-pulldown')!;
    const legPress = EQUIPMENT_LIST.find((e) => e.id === 'leg-press')!;

    expect(matchesEquipmentMuscleFilter(latPulldown, 'back')).toBe(true);
    expect(matchesEquipmentMuscleFilter(latPulldown, 'legs')).toBe(false);
    expect(matchesEquipmentMuscleFilter(legPress, 'legs')).toBe(true);

    expect(matchesEquipmentSearchQuery(latPulldown, 'sırt çekiş')).toBe(true);
    expect(matchesEquipmentSearchQuery(latPulldown, 'latissimus')).toBe(true);
    expect(matchesEquipmentSearchQuery(legPress, 'chest press')).toBe(false);

    const sampleRoutine: ExploreRoutineDoc = {
      id: 'r1',
      userId: 'u1',
      authorName: 'Ali',
      title: 'Üst Göğüs Hipertrofi',
      durationMin: 45,
      targetDays: 3,
      category: 'Kuvvet',
      goal: 'kas-gelistirme',
      equipments: ['Biyomekanik Chest Press Makinesi'],
      steps: ['3x10 Chest Press'],
      status: 'yayında',
    };

    expect(matchesRoutineMuscleFilter(sampleRoutine, 'chest')).toBe(true);
    expect(matchesRoutineMuscleFilter(sampleRoutine, 'legs')).toBe(false);
  });
});
