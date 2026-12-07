import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EquipmentMotionType } from '../../types/fitness';

interface EquipmentDemoPlayerProps {
  equipmentName: string;
  motionType: EquipmentMotionType;
  durationLabel: string;
  formMode?: 'correct' | 'incorrect';
  onFormModeChange?: (mode: 'correct' | 'incorrect') => void;
}

const LOOP_DURATION_SEC = 12;

interface PhaseCue {
  label: string;
  breath: string;
  activeStepIdx: number;
}

const MOTION_PHASE_OFFSETS: Record<EquipmentMotionType, number[]> = {
  'chest-press': [0.1, 1.3, 2.0, 3.1],
  'lat-pulldown': [0.1, 1.3, 2.0, 3.1],
  'leg-press': [0.1, 1.3, 2.0, 3.1],
  'water-rower': [0.1, 1.3, 2.0, 3.1],
  'cable-fly': [0.1, 1.3, 2.0, 3.1],
  'curved-run': [0.2, 1.2, 2.2, 3.2],
};

function getLocalizedPhaseCue(
  motionType: EquipmentMotionType,
  cycleT: number,
  isIncorrect: boolean,
  t: (key: string) => string
): PhaseCue {
  const forward = cycleT < 0.5;
  const activeStepIdx =
    cycleT < 0.22 ? 0 : cycleT < 0.45 ? 1 : cycleT < 0.65 ? 2 : 3;
  const modePrefix = isIncorrect ? 'wrong' : 'correct';
  const dirSuffix = forward ? 'Fwd' : 'Back';
  return {
    label: t(`equipment.cues.${motionType}.${modePrefix}${dirSuffix}Label`),
    breath: t(`equipment.cues.${motionType}.${modePrefix}${dirSuffix}Breath`),
    activeStepIdx,
  };
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawJoint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 8;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - head * Math.cos(angle - Math.PI / 6),
    y2 - head * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - head * Math.cos(angle + Math.PI / 6),
    y2 - head * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function renderMotionFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  motionType: EquipmentMotionType,
  elapsedSec: number,
  isIncorrect: boolean
) {
  ctx.clearRect(0, 0, w, h);

  // Stüdyo arka plan ızgarası
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#101316');
  bg.addColorStop(1, '#15191d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < w; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 40; gy < h; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Zemin çizgisi
  const floorY = h - 46;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, floorY);
  ctx.lineTo(w - 32, floorY);
  ctx.stroke();

  // 3 tekrar / 12 saniyelik pürüzsüz döngü (her 4 sn 1 tam tekrar)
  const repPhase = (elapsedSec % 4) / 4; // 0..1
  const smoothWave = 0.5 - 0.5 * Math.cos(repPhase * Math.PI * 2); // 0 -> 1 -> 0

  const accent = isIncorrect ? '#f59e0b' : '#00ff66';
  const bodyColor = '#e2e8f0';
  const machineColor = '#334155';
  const padColor = '#1e293b';

  if (motionType === 'chest-press') {
    // Makine çerçevesi
    drawLimb(ctx, 180, floorY, 180, 120, 12, machineColor);
    drawLimb(ctx, 170, floorY, 470, floorY, 8, machineColor);
    drawLimb(ctx, 430, floorY, 430, 80, 14, machineColor);
    // Ağırlık plakaları
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i < 3 ? accent : '#475569';
      ctx.fillRect(408, 130 + i * 15, 44, 10);
    }
    // Sırt ve koltuk minderi
    drawLimb(ctx, 210, 140, 210, 232, 16, padColor);
    drawLimb(ctx, 210, 238, 278, 238, 14, padColor);

    // Sporcu pozisyonu
    const hipX = isIncorrect ? 236 + smoothWave * 10 : 230;
    const hipY = isIncorrect ? 224 - smoothWave * 6 : 226;
    const shoulderX = isIncorrect ? 226 + smoothWave * 14 : 222;
    const shoulderY = isIncorrect ? 156 - smoothWave * 6 : 162;

    // Bacaklar
    drawLimb(ctx, hipX, hipY, 290, 235, 14, bodyColor);
    drawLimb(ctx, 290, 235, 295, floorY - 4, 12, bodyColor);
    // Gövde & Baş
    drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 18, bodyColor);
    // Göğüs kas vurgusu
    drawJoint(ctx, shoulderX + 12, shoulderY + 12, 12, isIncorrect ? 'rgba(245,158,11,0.35)' : 'rgba(0,255,102,0.45)');
    drawJoint(ctx, shoulderX - 2, shoulderY - 26, 15, bodyColor);

    // İtiş kolu + tutamak hareketi
    const pushMax = isIncorrect ? 115 : 95;
    const handX = shoulderX + 36 + smoothWave * pushMax;
    const handY = isIncorrect ? shoulderY - 12 : shoulderY + 10;
    const elbowX = (shoulderX + handX) / 2 - (isIncorrect ? 6 : 10);
    const elbowY = isIncorrect ? shoulderY - 6 : shoulderY + 26 - smoothWave * 10;

    // Makine itiş kolu
    drawLimb(ctx, 270, 95, handX, handY, 8, '#64748b');
    drawLimb(ctx, shoulderX, shoulderY, elbowX, elbowY, 11, bodyColor);
    drawLimb(ctx, elbowX, elbowY, handX, handY, 10, bodyColor);
    drawJoint(ctx, handX, handY, 6, accent);

    drawArrow(ctx, handX + 18, handY, handX + (repPhase < 0.5 ? 46 : -26), handY, accent);
  } else if (motionType === 'lat-pulldown') {
    // Çekiş kulesi
    drawLimb(ctx, 240, floorY, 470, floorY, 8, machineColor);
    drawLimb(ctx, 415, floorY, 415, 52, 14, machineColor);
    drawLimb(ctx, 290, 52, 415, 52, 10, machineColor);
    // Koltuk & diz pedi
    drawLimb(ctx, 260, 244, 330, 244, 14, padColor);
    drawLimb(ctx, 305, 244, 305, floorY, 10, machineColor);
    drawLimb(ctx, 315, 206, 345, 206, 12, padColor);

    const leanBack = isIncorrect ? 16 + smoothWave * 36 : 12;
    const hipX = 295;
    const hipY = 232;
    const shoulderX = hipX - leanBack;
    const shoulderY = 154 + (isIncorrect ? smoothWave * 16 : 0);

    // Bacaklar
    drawLimb(ctx, hipX, hipY, 332, 224, 14, bodyColor);
    drawLimb(ctx, 332, 224, 332, floorY - 4, 12, bodyColor);
    // Gövde & Baş
    drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 18, bodyColor);
    drawJoint(ctx, shoulderX - 6, shoulderY + 18, 13, isIncorrect ? 'rgba(245,158,11,0.35)' : 'rgba(0,255,102,0.45)');
    drawJoint(ctx, shoulderX - 3, shoulderY - 25, 14, bodyColor);

    // Bar & Kablo hareketi
    const barStartY = 88;
    const barEndY = isIncorrect ? 156 : 158;
    const barY = barStartY + smoothWave * (barEndY - barStartY);
    const barX = isIncorrect ? shoulderX - 18 : shoulderX + 18;

    drawLimb(ctx, 312, 52, barX, barY, 2.5, '#94a3b8');
    drawLimb(ctx, barX - 28, barY, barX + 28, barY, 5, accent);

    const elbowX = (shoulderX + barX) / 2 - 14;
    const elbowY = (shoulderY + barY) / 2 + 12;
    drawLimb(ctx, shoulderX, shoulderY, elbowX, elbowY, 11, bodyColor);
    drawLimb(ctx, elbowX, elbowY, barX, barY, 10, bodyColor);
    drawArrow(ctx, barX + 42, barY - 12, barX + 42, barY + (repPhase < 0.5 ? 24 : -24), accent);
  } else if (motionType === 'leg-press') {
    // 45° Kızak rayı
    drawLimb(ctx, 185, floorY, 475, floorY, 8, machineColor);
    drawLimb(ctx, 210, floorY, 445, 92, 12, machineColor);
    drawLimb(ctx, 188, 196, 250, 245, 16, padColor); // sırt minderi
    drawLimb(ctx, 245, 246, 288, 246, 14, padColor); // oturma

    const hipX = 250;
    const hipY = isIncorrect ? 236 - smoothWave * 14 : 236;
    const shoulderX = 205;
    const shoulderY = 192;

    drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 18, bodyColor);
    drawJoint(ctx, shoulderX - 16, shoulderY - 18, 14, bodyColor);
    drawLimb(ctx, shoulderX, shoulderY, 244, 248, 9, bodyColor); // tutamak tutan kol

    // Kızak itişi (0 = bükülü, 1 = yukarı itilmiş)
    const ext = isIncorrect ? smoothWave * 1.04 : 0.15 + smoothWave * 0.78;
    const footX = 335 + ext * 76;
    const footY = 195 - ext * 68;
    const kneeX = (hipX + footX) / 2 - (isIncorrect && ext > 0.9 ? 2 : 24 * (1 - ext * 0.65));
    const kneeY = (hipY + footY) / 2 - (isIncorrect && ext > 0.9 ? 2 : 34 * (1 - ext * 0.72));

    // Platform
    drawLimb(ctx, footX - 10, footY - 28, footX + 20, footY + 18, 10, accent);
    drawLimb(ctx, hipX, hipY, kneeX, kneeY, 15, bodyColor);
    drawLimb(ctx, kneeX, kneeY, footX, footY, 13, bodyColor);
    drawJoint(ctx, (hipX + kneeX) / 2, (hipY + kneeY) / 2, 12, isIncorrect ? 'rgba(245,158,11,0.35)' : 'rgba(0,255,102,0.45)');
    drawJoint(ctx, kneeX, kneeY, 7, isIncorrect && ext > 0.92 ? '#ef4444' : accent);

    drawArrow(
      ctx,
      footX + 28,
      footY - 12,
      footX + (repPhase < 0.5 ? -22 : 22),
      footY + (repPhase < 0.5 ? 20 : -20),
      accent
    );
  } else if (motionType === 'water-rower') {
    // Kürek rayı & su tankı
    drawLimb(ctx, 130, floorY - 12, 480, floorY - 12, 10, machineColor);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(178, floorY - 38, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(34,211,238,0.22)';
    ctx.beginPath();
    ctx.arc(178, floorY - 38, 24, 0, Math.PI * 2);
    ctx.fill();

    // Ayaklık & koltuk
    drawLimb(ctx, 224, floorY - 12, 242, floorY - 56, 8, '#475569');
    const slide = smoothWave; // 0 = önde, 1 = arkada
    const hipX = 278 + slide * 112;
    const hipY = floorY - 28;
    ctx.fillStyle = padColor;
    ctx.fillRect(hipX - 16, hipY + 4, 32, 10);

    const lean = isIncorrect
      ? 12 - slide * 6 // kambur/sabit
      : -18 + slide * 44; // önden geriye kontrollü geçiş
    const shoulderX = hipX + Math.sin((lean * Math.PI) / 180) * 68;
    const shoulderY = hipY - Math.cos((lean * Math.PI) / 180) * 68;

    // Bacaklar
    const kneeX = 238 + (hipX - 238) * 0.45;
    const kneeY = hipY - (1 - slide) * 44 - 6;
    drawLimb(ctx, hipX, hipY, kneeX, kneeY, 14, bodyColor);
    drawLimb(ctx, kneeX, kneeY, 236, floorY - 40, 12, bodyColor);

    // Sırt / Gövde
    if (isIncorrect) {
      // Kambur sırt eğrisi
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.quadraticCurveTo(hipX - 20, hipY - 42, shoulderX, shoulderY);
      ctx.stroke();
    } else {
      drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 16, bodyColor);
    }
    drawJoint(ctx, shoulderX, shoulderY - 22, 13, bodyColor);

    // Kollar & Kürek kablosu
    const armPull = isIncorrect
      ? Math.sin(repPhase * Math.PI) * 35
      : slide > 0.55
        ? ((slide - 0.55) / 0.45) * 48
        : 0;
    const handX = shoulderX - 66 + armPull;
    const handY = shoulderY + 12 - (isIncorrect && repPhase > 0.5 ? 24 : 0);
    const elbowX = (shoulderX + handX) / 2 + 10;
    const elbowY = shoulderY + 16;

    drawLimb(ctx, 200, floorY - 68, handX, handY, 2.5, accent);
    drawLimb(ctx, shoulderX, shoulderY, elbowX, elbowY, 10, bodyColor);
    drawLimb(ctx, elbowX, elbowY, handX, handY, 9, bodyColor);
    drawJoint(ctx, handX, handY, 5, accent);
  } else if (motionType === 'cable-fly') {
    // İki yan kule üstten görünüşe yakın 3/4 açı
    drawLimb(ctx, 130, floorY, 130, 56, 12, machineColor);
    drawLimb(ctx, 470, floorY, 470, 56, 12, machineColor);
    drawLimb(ctx, 130, 56, 470, 56, 8, machineColor);

    // Sporcu ortada
    const hipX = 300;
    const hipY = 188;
    const shoulderY = 122;
    const torsoLean = isIncorrect ? smoothWave * 14 : 0;

    // Bacaklar (bir adım önde duruş)
    drawLimb(ctx, hipX - 10, hipY, 275, floorY - 4, 13, bodyColor);
    drawLimb(ctx, hipX + 10, hipY, 328, floorY - 4, 13, bodyColor);
    drawLimb(ctx, hipX, hipY, hipX, shoulderY + torsoLean, 22, bodyColor);
    drawJoint(ctx, hipX, shoulderY - 22 + torsoLean, 14, bodyColor);
    drawJoint(ctx, hipX, shoulderY + 20 + torsoLean, 13, isIncorrect ? 'rgba(245,158,11,0.35)' : 'rgba(0,255,102,0.45)');

    // Sağ & Sol kol açılışı
    const span = 110 - smoothWave * 88;
    const leftHandX = hipX - span;
    const rightHandX = hipX + span;
    const handY = shoulderY + 26 + torsoLean + smoothWave * 16;
    const elbowDrop = isIncorrect ? 34 : 18;

    drawLimb(ctx, 134, 140, leftHandX, handY, 2.5, accent);
    drawLimb(ctx, 466, 140, rightHandX, handY, 2.5, accent);

    drawLimb(ctx, hipX - 24, shoulderY + torsoLean, (hipX - 24 + leftHandX) / 2 - 12, (shoulderY + handY) / 2 + elbowDrop, 10, bodyColor);
    drawLimb(ctx, (hipX - 24 + leftHandX) / 2 - 12, (shoulderY + handY) / 2 + elbowDrop, leftHandX, handY, 9, bodyColor);

    drawLimb(ctx, hipX + 24, shoulderY + torsoLean, (hipX + 24 + rightHandX) / 2 + 12, (shoulderY + handY) / 2 + elbowDrop, 10, bodyColor);
    drawLimb(ctx, (hipX + 24 + rightHandX) / 2 + 12, (shoulderY + handY) / 2 + elbowDrop, rightHandX, handY, 9, bodyColor);

    drawJoint(ctx, leftHandX, handY, 5, accent);
    drawJoint(ctx, rightHandX, handY, 5, accent);
  } else {
    // curved-run (Eğimli Koşu Bandı)
    // Kavisli taban
    ctx.strokeStyle = machineColor;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(185, floorY - 22);
    ctx.quadraticCurveTo(310, floorY + 8, 435, floorY - 26);
    ctx.stroke();

    // Korkuluk & ekran
    drawLimb(ctx, 390, floorY - 22, 418, 92, 10, machineColor);
    drawLimb(ctx, 355, 134, 418, 126, 8, machineColor);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(398, 72, 34, 24);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(398, 72, 34, 24);

    // Koşucu adımı (sürekli hızlı koşu fazı)
    const stride = elapsedSec * 5.2;
    const hipX = isIncorrect ? 295 : 322;
    const hipY = floorY - 102 + Math.abs(Math.sin(stride)) * 6;
    const lean = isIncorrect ? -4 : 11;
    const shoulderX = hipX + lean;
    const shoulderY = hipY - 62;

    drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 16, bodyColor);
    drawJoint(ctx, shoulderX + 4, shoulderY - 22, 13, bodyColor);

    // İki bacak koşu salınımı
    const lSwing = Math.sin(stride);
    const rSwing = Math.sin(stride + Math.PI);
    const lKneeX = hipX + lSwing * 28 + 10;
    const lKneeY = hipY + 42 - Math.max(0, lSwing) * 14;
    const lFootX = lKneeX + lSwing * 22 - 8;
    const lFootY = floorY - 22 - Math.max(0, -lSwing) * 16;

    const rKneeX = hipX + rSwing * 28 + 10;
    const rKneeY = hipY + 42 - Math.max(0, rSwing) * 14;
    const rFootX = rKneeX + rSwing * 22 - 8;
    const rFootY = floorY - 22 - Math.max(0, -rSwing) * 16;

    drawLimb(ctx, hipX, hipY, lKneeX, lKneeY, 13, '#cbd5e1');
    drawLimb(ctx, lKneeX, lKneeY, lFootX, lFootY, 11, '#cbd5e1');
    drawLimb(ctx, hipX, hipY, rKneeX, rKneeY, 13, bodyColor);
    drawLimb(ctx, rKneeX, rKneeY, rFootX, rFootY, 11, bodyColor);

    // Kollar
    if (isIncorrect) {
      // Korkuluğa tutunma
      drawLimb(ctx, shoulderX, shoulderY, 348, 138, 10, '#f59e0b');
      drawLimb(ctx, 348, 138, 384, 132, 9, '#f59e0b');
    } else {
      const armSwing = Math.sin(stride + Math.PI) * 22;
      drawLimb(ctx, shoulderX, shoulderY, shoulderX + armSwing - 6, shoulderY + 30, 10, bodyColor);
      drawLimb(ctx, shoulderX + armSwing - 6, shoulderY + 30, shoulderX + armSwing + 22, shoulderY + 26, 9, bodyColor);
    }

    drawArrow(ctx, 215, floorY - 38, 275, floorY - 34, accent);
  }
}

export default function EquipmentDemoPlayer({
  equipmentName,
  motionType,
  durationLabel,
  formMode: externalFormMode,
  onFormModeChange,
}: EquipmentDemoPlayerProps) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.25>(1);
  const [internalFormMode, setInternalFormMode] = useState<'correct' | 'incorrect'>(
    'correct'
  );
  const [elapsedSec, setElapsedSec] = useState(0);

  const formMode = externalFormMode ?? internalFormMode;
  const setFormMode = (next: 'correct' | 'incorrect') => {
    if (onFormModeChange) {
      onFormModeChange(next);
    } else {
      setInternalFormMode(next);
    }
  };

  const elapsedRef = useRef(0);
  useEffect(() => {
    elapsedRef.current = 0;
    setElapsedSec(0);
    setIsPlaying(true);
  }, [motionType]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (isPlaying) {
        elapsedRef.current =
          (elapsedRef.current + dt * speed) % LOOP_DURATION_SEC;
        setElapsedSec(elapsedRef.current);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderMotionFrame(
            ctx,
            canvas.width,
            canvas.height,
            motionType,
            elapsedRef.current,
            formMode === 'incorrect'
          );
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, motionType, formMode]);

  const cycleT = (elapsedSec % 4) / 4;
  const phaseCue = getLocalizedPhaseCue(
    motionType,
    cycleT,
    formMode === 'incorrect',
    t
  );
  const phaseOffsets = MOTION_PHASE_OFFSETS[motionType];
  const progressPct = Math.round((elapsedSec / LOOP_DURATION_SEC) * 100);

  const formatSec = (s: number) =>
    `0:${String(Math.floor(s)).padStart(2, '0')}`;

  return (
    <div className="bg-[#121416] border border-white/[0.08] rounded-xl overflow-hidden">
      {/* Üst Form Karşılaştırma Çubuğu */}
      <div className="px-4 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-[#16191c]">
        <div className="flex items-center gap-2 text-xs font-medium text-[#e2e8f0]">
          <span>{t('equipment.shortDemoVideo')}</span>
          <span className="text-[#64748b]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#94a3b8] tabular-nums">{durationLabel}</span>
        </div>

        <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#121416] border border-white/10">
          <button
            type="button"
            onClick={() => setFormMode('correct')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              formMode === 'correct'
                ? 'bg-[#00ff66] text-[#121416]'
                : 'text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t('equipment.correctForm')}</span>
          </button>
          <button
            type="button"
            onClick={() => setFormMode('incorrect')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              formMode === 'incorrect'
                ? 'bg-amber-400 text-[#121416]'
                : 'text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{t('equipment.incorrectExample')}</span>
          </button>
        </div>
      </div>

      {/* Video Canvas Alanı */}
      <div className="relative aspect-[16/9] w-full bg-[#101316]">
        <canvas
          ref={canvasRef}
          width={600}
          height={338}
          aria-label={t('equipment.videoAria', { name: equipmentName })}
          className="w-full h-full block"
        />

        {/* Canlı Faz ve Nefes Yönergesi */}
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold backdrop-blur-md border ${
              formMode === 'incorrect'
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'bg-[#121416]/85 border-[#00ff66]/40 text-[#e2e8f0]'
            }`}
          >
            {phaseCue.label}
          </div>
          <div
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold backdrop-blur-md border ${
              formMode === 'incorrect'
                ? 'bg-red-500/20 border-red-400/40 text-red-200'
                : 'bg-[#00ff66]/15 border-[#00ff66]/40 text-[#00ff66]'
            }`}
          >
            {phaseCue.breath}
          </div>
        </div>
      </div>

      {/* Video Kontrolleri & İnteraktif Faz Seçici */}
      <div className="px-4 py-3 border-t border-white/[0.08] bg-[#16191c] space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {phaseOffsets.map((secOffset, idx) => {
            const isPhaseActive = phaseCue.activeStepIdx === idx;
            const stepLabel = t(`equipment.phases.${motionType}.${idx}`);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  elapsedRef.current = secOffset;
                  setElapsedSec(secOffset);
                  setIsPlaying(false);
                }}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors text-left truncate cursor-pointer ${
                  isPhaseActive
                    ? formMode === 'incorrect'
                      ? 'bg-amber-400/15 border-amber-400/60 text-amber-200'
                      : 'bg-[#00ff66]/15 border-[#00ff66]/60 text-[#00ff66]'
                    : 'bg-[#121416] border-white/[0.06] text-[#94a3b8] hover:text-[#e2e8f0] hover:border-white/20'
                }`}
              >
                {stepLabel}
              </button>
            );
          })}
        </div>

        <input
          type="range"
          min={0}
          max={LOOP_DURATION_SEC}
          step={0.1}
          value={elapsedSec}
          aria-label={t('equipment.timelineAria')}
          onChange={(e) => {
            const val = Number(e.target.value);
            elapsedRef.current = val;
            setElapsedSec(val);
          }}
          className="w-full h-1.5 accent-[#00ff66] cursor-pointer"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>{t('equipment.pause')}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>{t('equipment.play')}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                elapsedRef.current = 0;
                setElapsedSec(0);
                setIsPlaying(true);
              }}
              aria-label={t('equipment.replayAria')}
              className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs text-[#94a3b8] tabular-nums ml-1">
              {formatSec(elapsedSec)} / 0:12 ({progressPct}%)
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[11px] text-[#94a3b8] mr-1">{t('equipment.speedLabel')}</span>
            {([0.75, 1, 1.25] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeed(rate)}
                className={`px-2 py-1 rounded text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                  speed === rate
                    ? 'bg-[#00ff66]/20 text-[#00ff66] border border-[#00ff66]/40'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
