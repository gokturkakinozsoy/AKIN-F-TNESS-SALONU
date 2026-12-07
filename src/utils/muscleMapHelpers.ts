import { EQUIPMENT_LIST } from '../data/equipment';
import type { EquipmentItem, MuscleRegionId } from '../types/fitness';
import type { MuscleFilter } from './urlQuerySync';

export interface MuscleRegionMeta {
  id: MuscleRegionId;
  view: 'front' | 'back' | 'both';
  filterGroup: Exclude<MuscleFilter, 'Tümü'>;
  i18nKey: string;
  defaultLabel: string;
}

export const MUSCLE_REGION_META: Record<MuscleRegionId, MuscleRegionMeta> = {
  chest: {
    id: 'chest',
    view: 'front',
    filterGroup: 'chest',
    i18nKey: 'equipment.regions.chest',
    defaultLabel: 'Göğüs (Pektoral)',
  },
  shoulders: {
    id: 'shoulders',
    view: 'both',
    filterGroup: 'shoulders-arms',
    i18nKey: 'equipment.regions.shoulders',
    defaultLabel: 'Omuz (Deltoid)',
  },
  biceps: {
    id: 'biceps',
    view: 'front',
    filterGroup: 'shoulders-arms',
    i18nKey: 'equipment.regions.biceps',
    defaultLabel: 'Ön Kol (Biceps)',
  },
  triceps: {
    id: 'triceps',
    view: 'back',
    filterGroup: 'shoulders-arms',
    i18nKey: 'equipment.regions.triceps',
    defaultLabel: 'Arka Kol (Triceps)',
  },
  core: {
    id: 'core',
    view: 'front',
    filterGroup: 'core-cardio',
    i18nKey: 'equipment.regions.core',
    defaultLabel: 'Karın & Core',
  },
  cardio: {
    id: 'cardio',
    view: 'front',
    filterGroup: 'core-cardio',
    i18nKey: 'equipment.regions.cardio',
    defaultLabel: 'Kardiyo & Kalp-Damar',
  },
  'upper-back': {
    id: 'upper-back',
    view: 'back',
    filterGroup: 'back',
    i18nKey: 'equipment.regions.upperBack',
    defaultLabel: 'Üst Sırt & Trapez',
  },
  lats: {
    id: 'lats',
    view: 'back',
    filterGroup: 'back',
    i18nKey: 'equipment.regions.lats',
    defaultLabel: 'Kanat (Latissimus Dorsi)',
  },
  'lower-back': {
    id: 'lower-back',
    view: 'back',
    filterGroup: 'back',
    i18nKey: 'equipment.regions.lowerBack',
    defaultLabel: 'Alt Sırt & Bel',
  },
  quads: {
    id: 'quads',
    view: 'front',
    filterGroup: 'legs',
    i18nKey: 'equipment.regions.quads',
    defaultLabel: 'Ön Bacak (Quadriceps)',
  },
  hamstrings: {
    id: 'hamstrings',
    view: 'back',
    filterGroup: 'legs',
    i18nKey: 'equipment.regions.hamstrings',
    defaultLabel: 'Arka Bacak (Hamstring)',
  },
  glutes: {
    id: 'glutes',
    view: 'back',
    filterGroup: 'legs',
    i18nKey: 'equipment.regions.glutes',
    defaultLabel: 'Kalça (Gluteus)',
  },
  calves: {
    id: 'calves',
    view: 'both',
    filterGroup: 'legs',
    i18nKey: 'equipment.regions.calves',
    defaultLabel: 'Baldır (Calves)',
  },
};

export const ORDERED_FRONT_REGIONS: MuscleRegionId[] = [
  'shoulders',
  'chest',
  'cardio',
  'biceps',
  'core',
  'quads',
  'calves',
];

export const ORDERED_BACK_REGIONS: MuscleRegionId[] = [
  'upper-back',
  'shoulders',
  'lats',
  'triceps',
  'lower-back',
  'glutes',
  'hamstrings',
  'calves',
];

export const ALL_INTERACTIVE_REGIONS: MuscleRegionId[] = [
  'shoulders',
  'chest',
  'cardio',
  'biceps',
  'core',
  'quads',
  'calves',
  'upper-back',
  'lats',
  'triceps',
  'lower-back',
  'glutes',
  'hamstrings',
];

export function mapMuscleRegionToFilter(
  region: MuscleRegionId
): Exclude<MuscleFilter, 'Tümü'> {
  return MUSCLE_REGION_META[region].filterGroup;
}

export function getEquipmentForMuscleRegion(
  region: MuscleRegionId,
  list: EquipmentItem[] = EQUIPMENT_LIST
): EquipmentItem[] {
  return list.filter(
    (item) =>
      item.muscleActivation.primary.includes(region) ||
      item.muscleActivation.secondary.includes(region)
  );
}

export function isRegionHighlightedByFilter(
  region: MuscleRegionId,
  activeFilter: MuscleFilter
): boolean {
  if (activeFilter === 'Tümü') return false;
  return MUSCLE_REGION_META[region].filterGroup === activeFilter;
}
