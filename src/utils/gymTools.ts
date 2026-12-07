import type { MuscleGroup, RoutineCategory } from '../types/fitness';

export type BarWeightOption = 20 | 15 | 10 | 0;
export type SetKind = 'normal' | 'superset' | 'dropset';
export type SummaryCardFormat = 'story' | 'square';

export interface PlateSpec {
  weightKg: number;
  label: string;
  color: string;
  textColor: string;
  heightRatio: number;
  thicknessPx: number;
}

export const STANDARD_PLATES_KG: PlateSpec[] = [
  {
    weightKg: 25,
    label: '25 kg',
    color: '#ef4444',
    textColor: '#ffffff',
    heightRatio: 1,
    thicknessPx: 14,
  },
  {
    weightKg: 20,
    label: '20 kg',
    color: '#3b82f6',
    textColor: '#ffffff',
    heightRatio: 0.96,
    thicknessPx: 13,
  },
  {
    weightKg: 15,
    label: '15 kg',
    color: '#f59e0b',
    textColor: '#121416',
    heightRatio: 0.88,
    thicknessPx: 11,
  },
  {
    weightKg: 10,
    label: '10 kg',
    color: '#10b981',
    textColor: '#121416',
    heightRatio: 0.78,
    thicknessPx: 10,
  },
  {
    weightKg: 5,
    label: '5 kg',
    color: '#e2e8f0',
    textColor: '#121416',
    heightRatio: 0.64,
    thicknessPx: 8,
  },
  {
    weightKg: 2.5,
    label: '2.5 kg',
    color: '#94a3b8',
    textColor: '#121416',
    heightRatio: 0.54,
    thicknessPx: 7,
  },
  {
    weightKg: 1.25,
    label: '1.25 kg',
    color: '#38bdf8',
    textColor: '#121416',
    heightRatio: 0.45,
    thicknessPx: 6,
  },
];

export interface PlateCountItem extends PlateSpec {
  count: number;
}

export interface BarbellPlateCalculation {
  targetWeightKg: number;
  barWeightKg: number;
  perSideTargetKg: number;
  platesPerSide: PlateCountItem[];
  expandedPerSide: PlateSpec[];
  actualPerSideKg: number;
  actualTotalKg: number;
  remainderKg: number;
  isExactMatch: boolean;
}

export function calculateBarbellPlates(
  targetWeightKg: number,
  barWeightKg = 20,
  availablePlatesKg: number[] = STANDARD_PLATES_KG.map((p) => p.weightKg)
): BarbellPlateCalculation {
  const safeTarget = Math.max(0, Math.round((Number(targetWeightKg) || 0) * 4) / 4);
  const safeBar = Math.max(0, Number(barWeightKg) || 0);

  if (safeTarget <= safeBar) {
    return {
      targetWeightKg: safeTarget,
      barWeightKg: safeBar,
      perSideTargetKg: 0,
      platesPerSide: [],
      expandedPerSide: [],
      actualPerSideKg: 0,
      actualTotalKg: safeBar,
      remainderKg: Number((safeTarget - safeBar).toFixed(2)),
      isExactMatch: Math.abs(safeTarget - safeBar) < 0.01,
    };
  }

  const allowedSet = new Set(availablePlatesKg);
  const sortedSpecs = STANDARD_PLATES_KG.filter((p) =>
    allowedSet.has(p.weightKg)
  ).sort((a, b) => b.weightKg - a.weightKg);

  const perSideTargetKg = (safeTarget - safeBar) / 2;
  let remainingUnits = Math.round(perSideTargetKg * 100);

  const platesPerSide: PlateCountItem[] = [];
  const expandedPerSide: PlateSpec[] = [];

  for (const spec of sortedSpecs) {
    const plateUnits = Math.round(spec.weightKg * 100);
    if (plateUnits <= 0 || remainingUnits < plateUnits) continue;
    const count = Math.floor(remainingUnits / plateUnits);
    if (count > 0) {
      platesPerSide.push({ ...spec, count });
      for (let i = 0; i < count; i++) {
        expandedPerSide.push(spec);
      }
      remainingUnits -= count * plateUnits;
    }
  }

  const actualPerSideKg = Number(
    platesPerSide
      .reduce((acc, p) => acc + p.weightKg * p.count, 0)
      .toFixed(2)
  );
  const actualTotalKg = Number((safeBar + actualPerSideKg * 2).toFixed(2));
  const remainderKg = Number((safeTarget - actualTotalKg).toFixed(2));

  return {
    targetWeightKg: safeTarget,
    barWeightKg: safeBar,
    perSideTargetKg: Number(perSideTargetKg.toFixed(2)),
    platesPerSide,
    expandedPerSide,
    actualPerSideKg,
    actualTotalKg,
    remainderKg,
    isExactMatch: Math.abs(remainderKg) < 0.01,
  };
}

export interface OneRepMaxZone {
  pct: number;
  repRange: string;
  weightKg: number;
}

export interface OneRepMaxResult {
  weightKg: number;
  reps: number;
  epleyKg: number;
  brzyckiKg: number;
  lombardiKg: number;
  estimated1RM: number;
  zones: OneRepMaxZone[];
}

function roundHalfKg(val: number): number {
  return Math.max(0, Math.round(val * 2) / 2);
}

export function calculateOneRepMax(
  weightKg: number,
  reps: number
): OneRepMaxResult {
  const safeWeight = Math.max(0, Number(weightKg) || 0);
  const safeReps = Math.max(1, Math.min(30, Math.round(Number(reps) || 1)));

  if (safeWeight <= 0) {
    return {
      weightKg: 0,
      reps: safeReps,
      epleyKg: 0,
      brzyckiKg: 0,
      lombardiKg: 0,
      estimated1RM: 0,
      zones: [100, 95, 90, 85, 80, 75, 70, 60].map((pct) => ({
        pct,
        repRange: getRepRangeForPct(pct),
        weightKg: 0,
      })),
    };
  }

  if (safeReps === 1) {
    const exact = roundHalfKg(safeWeight);
    return {
      weightKg: safeWeight,
      reps: 1,
      epleyKg: exact,
      brzyckiKg: exact,
      lombardiKg: exact,
      estimated1RM: exact,
      zones: [100, 95, 90, 85, 80, 75, 70, 60].map((pct) => ({
        pct,
        repRange: getRepRangeForPct(pct),
        weightKg: roundHalfKg((exact * pct) / 100),
      })),
    };
  }

  const epleyRaw = safeWeight * (1 + safeReps / 30);
  const brzyckiRaw =
    safeReps < 37 ? safeWeight * (36 / (37 - safeReps)) : epleyRaw;
  const lombardiRaw = safeWeight * Math.pow(safeReps, 0.1);

  const epleyKg = Number(epleyRaw.toFixed(1));
  const brzyckiKg = Number(brzyckiRaw.toFixed(1));
  const lombardiKg = Number(lombardiRaw.toFixed(1));
  const estimated1RM = roundHalfKg((epleyRaw + brzyckiRaw + lombardiRaw) / 3);

  const zones = [100, 95, 90, 85, 80, 75, 70, 60].map((pct) => ({
    pct,
    repRange: getRepRangeForPct(pct),
    weightKg: roundHalfKg((estimated1RM * pct) / 100),
  }));

  return {
    weightKg: safeWeight,
    reps: safeReps,
    epleyKg,
    brzyckiKg,
    lombardiKg,
    estimated1RM,
    zones,
  };
}

function getRepRangeForPct(pct: number): string {
  switch (pct) {
    case 100:
      return '1';
    case 95:
      return '2';
    case 90:
      return '3-4';
    case 85:
      return '5-6';
    case 80:
      return '7-8';
    case 75:
      return '9-10';
    case 70:
      return '11-12';
    default:
      return '15+';
  }
}

export interface DropStage {
  weightKg: number;
  reps: number;
}

export interface WorkoutSetEntry {
  id: string;
  exerciseName: string;
  kind: SetKind;
  weightKg: number;
  reps: number;
  pairedExercise?: string;
  pairedWeightKg?: number;
  pairedReps?: number;
  dropStages?: DropStage[];
  loggedAtSec: number;
}

export interface SessionSummaryMetrics {
  normalCount: number;
  supersetCount: number;
  dropsetCount: number;
  totalCompletedSets: number;
  totalVolumeKg: number;
  heaviestWeightKg: number;
  avgWeightKg: number;
  bestEstimated1RM: number;
}

export function computeEntrySetCount(entry: WorkoutSetEntry): number {
  if (entry.kind === 'superset') return 2;
  if (entry.kind === 'dropset') {
    return Math.max(1, entry.dropStages?.length || 1);
  }
  return 1;
}

export function computeEntryVolumeKg(entry: WorkoutSetEntry): number {
  if (entry.kind === 'superset') {
    const mainVol = (Number(entry.weightKg) || 0) * (Number(entry.reps) || 0);
    const pairedVol =
      (Number(entry.pairedWeightKg) || 0) * (Number(entry.pairedReps) || 0);
    return Math.round(mainVol + pairedVol);
  }
  if (entry.kind === 'dropset' && entry.dropStages && entry.dropStages.length > 0) {
    return Math.round(
      entry.dropStages.reduce(
        (acc, st) => acc + (Number(st.weightKg) || 0) * (Number(st.reps) || 0),
        0
      )
    );
  }
  return Math.round((Number(entry.weightKg) || 0) * (Number(entry.reps) || 0));
}

export function computeWorkoutSessionStats(
  entries: WorkoutSetEntry[],
  fallbackSets: number,
  fallbackWeightKg: number
): SessionSummaryMetrics {
  if (entries.length === 0) {
    const sets = Math.max(1, Math.round(fallbackSets) || 1);
    const wt = Math.max(0, Number(fallbackWeightKg) || 0);
    return {
      normalCount: sets,
      supersetCount: 0,
      dropsetCount: 0,
      totalCompletedSets: sets,
      totalVolumeKg: Math.round(sets * wt * 10),
      heaviestWeightKg: wt,
      avgWeightKg: wt,
      bestEstimated1RM: wt > 0 ? calculateOneRepMax(wt, 8).estimated1RM : 0,
    };
  }

  let normalCount = 0;
  let supersetCount = 0;
  let dropsetCount = 0;
  let totalCompletedSets = 0;
  let totalVolumeKg = 0;
  let heaviestWeightKg = 0;
  let bestEstimated1RM = 0;
  let weightSum = 0;
  let weightPoints = 0;

  for (const entry of entries) {
    if (entry.kind === 'superset') supersetCount += 1;
    else if (entry.kind === 'dropset') dropsetCount += 1;
    else normalCount += 1;

    totalCompletedSets += computeEntrySetCount(entry);
    totalVolumeKg += computeEntryVolumeKg(entry);

    const candidatePairs: Array<{ w: number; r: number }> = [];
    if (entry.kind === 'dropset' && entry.dropStages?.length) {
      for (const st of entry.dropStages) {
        candidatePairs.push({
          w: Math.max(0, Number(st.weightKg) || 0),
          r: Math.max(1, Number(st.reps) || 1),
        });
      }
    } else {
      candidatePairs.push({
        w: Math.max(0, Number(entry.weightKg) || 0),
        r: Math.max(1, Number(entry.reps) || 1),
      });
      if (entry.kind === 'superset' && entry.pairedExercise) {
        candidatePairs.push({
          w: Math.max(0, Number(entry.pairedWeightKg) || 0),
          r: Math.max(1, Number(entry.pairedReps) || 1),
        });
      }
    }

    for (const pair of candidatePairs) {
      if (pair.w > heaviestWeightKg) heaviestWeightKg = pair.w;
      if (pair.w > 0) {
        weightSum += pair.w;
        weightPoints += 1;
        const rm = calculateOneRepMax(pair.w, pair.r).estimated1RM;
        if (rm > bestEstimated1RM) bestEstimated1RM = rm;
      }
    }
  }

  const avgWeightKg =
    weightPoints > 0
      ? Math.round((weightSum / weightPoints) * 10) / 10
      : Math.max(0, Number(fallbackWeightKg) || 0);

  return {
    normalCount,
    supersetCount,
    dropsetCount,
    totalCompletedSets: Math.max(totalCompletedSets, fallbackSets),
    totalVolumeKg,
    heaviestWeightKg,
    avgWeightKg,
    bestEstimated1RM,
  };
}

export function buildCompactSessionNotes(
  userNotes: string,
  metrics: SessionSummaryMetrics,
  labels: {
    supersetTag: string;
    dropsetTag: string;
    est1RmTag: string;
    volumeTag: string;
  }
): string | undefined {
  const parts: string[] = [];
  if (metrics.supersetCount > 0) {
    parts.push(`${labels.supersetTag}: ${metrics.supersetCount}`);
  }
  if (metrics.dropsetCount > 0) {
    parts.push(`${labels.dropsetTag}: ${metrics.dropsetCount}`);
  }
  if (metrics.bestEstimated1RM > 0) {
    parts.push(`${labels.est1RmTag}: ${metrics.bestEstimated1RM} kg`);
  }
  if (metrics.totalVolumeKg > 0 && (metrics.supersetCount > 0 || metrics.dropsetCount > 0)) {
    parts.push(`${labels.volumeTag}: ${metrics.totalVolumeKg} kg`);
  }

  const metaLine = parts.join(' · ');
  const trimmedNote = userNotes.trim();

  if (trimmedNote && metaLine) {
    return `${trimmedNote} (${metaLine})`.slice(0, 300);
  }
  if (trimmedNote) return trimmedNote.slice(0, 300);
  if (metaLine) return metaLine.slice(0, 300);
  return undefined;
}

export interface WorkoutSummaryCardData {
  title: string;
  category: RoutineCategory;
  categoryLabel: string;
  muscleGroup: MuscleGroup | string;
  muscleLabel: string;
  performedDate: string;
  durationMin: number;
  completedSets: number;
  totalVolumeKg: number;
  heaviestWeightKg: number;
  bestEstimated1RM: number;
  supersetCount: number;
  dropsetCount: number;
  weeklyStreak?: number;
  athleteName?: string;
  highlightLines: string[];
  notes?: string;
}

export interface SummaryCardCanvasLabels {
  brandTitle: string;
  eyebrow: string;
  durationLabel: string;
  setsLabel: string;
  volumeLabel: string;
  oneRmLabel: string;
  highlightsLabel: string;
  supersetTag: string;
  dropsetTag: string;
  streakText: string;
  footerSite: string;
  minShort: string;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function renderWorkoutSummaryCardCanvas(
  data: WorkoutSummaryCardData,
  format: SummaryCardFormat,
  labels: SummaryCardCanvasLabels
): HTMLCanvasElement {
  const isStory = format === 'story';
  const width = 1080;
  const height = isStory ? 1920 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Zemin
  ctx.fillStyle = '#0f1215';
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent gradient band
  const grad = ctx.createLinearGradient(0, 0, width, height * 0.45);
  grad.addColorStop(0, 'rgba(0, 255, 102, 0.12)');
  grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
  grad.addColorStop(1, 'rgba(15, 18, 21, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Dış kart çerçevesi
  const pad = isStory ? 64 : 52;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.fillStyle = '#161a1e';
  ctx.strokeStyle = 'rgba(0, 255, 102, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(pad, pad, cardW, cardH, 32);
  ctx.fill();
  ctx.stroke();

  const innerX = pad + 54;
  const innerW = cardW - 108;
  let y = pad + 72;

  // Marka & tarih üst satırı
  ctx.fillStyle = '#00ff66';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(labels.brandTitle, innerX, y);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px sans-serif';
  const dateWidth = ctx.measureText(data.performedDate).width;
  ctx.fillText(data.performedDate, innerX + innerW - dateWidth, y);

  y += isStory ? 54 : 42;
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    `${labels.eyebrow} · ${data.categoryLabel} · ${data.muscleLabel}`,
    innerX,
    y
  );

  // Antrenman başlığı
  y += isStory ? 64 : 54;
  ctx.fillStyle = '#f1f5f9';
  ctx.font = isStory ? 'bold 58px sans-serif' : 'bold 46px sans-serif';
  const titleLines = wrapCanvasText(ctx, data.title, innerW).slice(0, 2);
  for (const line of titleLines) {
    ctx.fillText(line, innerX, y);
    y += isStory ? 68 : 54;
  }

  if (data.athleteName) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 24px sans-serif';
    ctx.fillText(data.athleteName, innerX, y + 4);
    y += 40;
  }

  // Ayırıcı çizgi
  y += isStory ? 28 : 16;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  y += isStory ? 44 : 32;

  // 4 Metrik Kartı (2x2)
  const gap = 22;
  const boxW = (innerW - gap) / 2;
  const boxH = isStory ? 176 : 124;

  const metricItems = [
    {
      label: labels.durationLabel,
      value: `${data.durationMin} ${labels.minShort}`,
      accent: '#e2e8f0',
    },
    {
      label: labels.setsLabel,
      value: String(data.completedSets),
      accent: '#00ff66',
    },
    {
      label: labels.volumeLabel,
      value: `${data.totalVolumeKg.toLocaleString('tr-TR')} kg`,
      accent: '#38bdf8',
    },
    {
      label: labels.oneRmLabel,
      value:
        data.bestEstimated1RM > 0
          ? `${data.bestEstimated1RM} kg`
          : `${data.heaviestWeightKg} kg`,
      accent: '#00ff66',
    },
  ];

  metricItems.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = innerX + col * (boxW + gap);
    const by = y + row * (boxH + gap);

    ctx.fillStyle = '#111417';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = isStory ? '600 22px sans-serif' : '600 18px sans-serif';
    ctx.fillText(m.label, bx + 28, by + (isStory ? 52 : 40));

    ctx.fillStyle = m.accent;
    ctx.font = isStory ? 'bold 52px sans-serif' : 'bold 38px sans-serif';
    ctx.fillText(m.value, bx + 28, by + (isStory ? 128 : 96));
  });

  y += boxH * 2 + gap + (isStory ? 44 : 28);

  // Superset / Dropset Özeti
  if (data.supersetCount > 0 || data.dropsetCount > 0) {
    const techParts: string[] = [];
    if (data.supersetCount > 0) {
      techParts.push(`${labels.supersetTag}: ${data.supersetCount}`);
    }
    if (data.dropsetCount > 0) {
      techParts.push(`${labels.dropsetTag}: ${data.dropsetCount}`);
    }
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(techParts.join('   ·   '), innerX, y);
    y += isStory ? 48 : 34;
  }

  // Öne Çıkan Setler
  const maxLines = isStory ? 7 : 4;
  const visibleHighlights = data.highlightLines.slice(0, maxLines);
  if (visibleHighlights.length > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(labels.highlightsLabel, innerX, y);
    y += isStory ? 40 : 30;

    for (const line of visibleHighlights) {
      const rowH = isStory ? 62 : 44;
      ctx.fillStyle = '#111417';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(innerX, y - (isStory ? 38 : 28), innerW, rowH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = isStory ? '500 24px sans-serif' : '500 20px sans-serif';
      const trimmed =
        line.length > 56 ? `${line.slice(0, 53)}...` : line;
      ctx.fillText(trimmed, innerX + 20, y + (isStory ? 2 : 0));
      y += rowH + (isStory ? 14 : 10);
    }
  } else if (data.notes) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 24px sans-serif';
    const noteLines = wrapCanvasText(ctx, data.notes, innerW).slice(0, 3);
    for (const line of noteLines) {
      ctx.fillText(line, innerX, y);
      y += 34;
    }
  }

  // Alt bant
  const footerY = pad + cardH - 48;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 40);
  ctx.lineTo(innerX + innerW, footerY - 40);
  ctx.stroke();

  if (data.weeklyStreak && data.weeklyStreak > 0) {
    ctx.fillStyle = '#00ff66';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(labels.streakText, innerX, footerY);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px sans-serif';
  const siteW = ctx.measureText(labels.footerSite).width;
  ctx.fillText(labels.footerSite, innerX + innerW - siteW, footerY);

  return canvas;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } else {
      resolve(null);
    }
  });
}

export function downloadCanvasPng(
  canvas: HTMLCanvasElement,
  filename: string
): void {
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
}
