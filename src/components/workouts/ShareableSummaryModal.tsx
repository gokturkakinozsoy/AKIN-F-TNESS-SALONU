import React, { useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  Flame,
  Share2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SharedRoutineDoc } from '../../MyWorkoutsPage';
import { ADMIN_GOAL_LABEL_MAP } from '../../data/equipment';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';

interface ShareableSummaryModalProps {
  routine: SharedRoutineDoc;
  weeklyStreak: number;
  completedSessionsCount: number;
  onClose: () => void;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export default function ShareableSummaryModal({
  routine,
  weeklyStreak,
  completedSessionsCount,
  onClose,
}: ShareableSummaryModalProps) {
  const { t, i18n } = useTranslation();
  const [copied, setCopied] = useState(false);
  const modalRef = useAccessibleModal({ isOpen: true, onClose });

  const categoryLabel = t(`common.categories.${routine.category}`, {
    defaultValue: routine.category,
  });
  const goalLabel = routine.goal
    ? t(`common.goals.${routine.goal}`, {
        defaultValue: ADMIN_GOAL_LABEL_MAP[routine.goal] || routine.goal,
      })
    : categoryLabel;

  const formatShareText = () => {
    const equipmentsText = (routine.equipments || [])
      .map((e) => `• ${e}`)
      .join('\n');
    const stepsText = (routine.steps || [])
      .map((s, idx) => `${idx + 1}. ${s}`)
      .join('\n');

    return `🏋️ ${routine.title}
📍 ${t('workouts.summaryModal.summaryBrandSubtitle')}
${t('workouts.summaryModal.summaryCategoryGoal', { category: categoryLabel, goal: goalLabel })}
${t('workouts.summaryModal.summaryDurationWeekly', { duration: routine.durationMin, days: routine.targetDays })}
${t('workouts.summaryModal.summaryStreakSessions', { streak: weeklyStreak, sessions: completedSessionsCount })}

${t('workouts.summaryModal.summaryEquipmentsHeading')}
${equipmentsText}

${t('workouts.summaryModal.summaryStepsHeading')}
${stepsText}`;
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formatShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard fallback silently ignored if blocked
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Arka plan
    ctx.fillStyle = '#121416';
    ctx.fillRect(0, 0, 1080, 1080);

    // Dış çerçeve kartı
    ctx.fillStyle = '#1a1d20';
    ctx.strokeStyle = 'rgba(0, 255, 102, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(56, 56, 968, 968, 28);
    ctx.fill();
    ctx.stroke();

    // Üst marka şeridi
    ctx.fillStyle = '#00ff66';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(t('workouts.summaryModal.canvasHeader'), 104, 130);

    // Başlık
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 48px sans-serif';
    const titleLines = wrapTextLines(ctx, routine.title, 860).slice(0, 2);
    let y = 205;
    for (const line of titleLines) {
      ctx.fillText(line, 104, y);
      y += 58;
    }

    // Etiketler / Metrik kutuları
    y += 18;
    const metrics = [
      { label: t('workouts.summaryModal.canvasCategory'), value: categoryLabel },
      {
        label: t('workouts.summaryModal.canvasDuration'),
        value: `${routine.durationMin} ${t('common.minShort')}`,
      },
      {
        label: t('workouts.summaryModal.canvasWeekly'),
        value: t('workouts.summaryModal.daysValue', { count: routine.targetDays }),
      },
      {
        label: t('workouts.summaryModal.canvasStreakSessions'),
        value: `${weeklyStreak} ${t('common.weekShort')} · ${completedSessionsCount}`,
      },
    ];
    const boxW = 205;
    metrics.forEach((m, i) => {
      const bx = 104 + i * (boxW + 14);
      ctx.fillStyle = '#121416';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, y, boxW, 96, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(m.label, bx + 18, y + 34);

      ctx.fillStyle = '#00ff66';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(m.value, bx + 18, y + 72);
    });

    y += 145;
    ctx.fillStyle = '#00ff66';
    ctx.font = 'bold 22px sans-serif';
    const upperLocale = i18n.language.startsWith('en') ? 'en-US' : 'tr-TR';
    ctx.fillText(
      t('workouts.summaryModal.canvasGoalPrefix', {
        goal: goalLabel.toLocaleUpperCase(upperLocale),
      }),
      104,
      y
    );

    // Ekipmanlar
    y += 45;
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(t('workouts.summaryModal.canvasEquipments'), 104, y);
    y += 34;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '24px sans-serif';
    const eqText = (routine.equipments || []).slice(0, 6).join('  ·  ');
    const eqLines = wrapTextLines(ctx, eqText, 860).slice(0, 2);
    for (const line of eqLines) {
      ctx.fillText(line, 104, y);
      y += 34;
    }

    // Adımlar
    y += 28;
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(t('workouts.summaryModal.canvasSteps'), 104, y);
    y += 38;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px sans-serif';
    const visibleSteps = (routine.steps || []).slice(0, 5);
    visibleSteps.forEach((st, idx) => {
      const stepLines = wrapTextLines(ctx, `${idx + 1}. ${st}`, 860).slice(0, 2);
      for (const sLine of stepLines) {
        if (y < 935) {
          ctx.fillText(sLine, 104, y);
          y += 32;
        }
      }
      y += 6;
    });

    // Alt bilgi
    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px sans-serif';
    ctx.fillText(
      t('workouts.summaryModal.canvasAuthor', { author: routine.authorName }),
      104,
      980
    );

    const link = document.createElement('a');
    link.download = `${routine.title
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9ğüşöçı]+/gi, '-')}-ozet.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-summary-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="bg-[#1a1d20] border border-white/[0.12] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00ff66]">
            <Share2 className="w-4 h-4" />
            <span>{t('workouts.summaryModal.headerBadge')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Kart Önizleme */}
        <div className="p-6 space-y-5">
          <div className="bg-[#121416] border border-[#00ff66]/35 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#00ff66]">
                {t('brand.fullName')} · {categoryLabel}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-[#00ff66]/10 border border-[#00ff66]/30 text-[#00ff66] font-semibold">
                {goalLabel}
              </span>
            </div>

            <h3
              id="share-summary-title"
              className="font-display text-2xl font-bold text-[#e2e8f0]"
            >
              {routine.title}
            </h3>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-[#1a1d20] border border-white/[0.08]">
                <span className="text-[#94a3b8] block mb-0.5">
                  {t('workouts.summaryModal.duration')}
                </span>
                <span className="font-bold text-[#e2e8f0] inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
                  {routine.durationMin} {t('common.minShort')}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-[#1a1d20] border border-white/[0.08]">
                <span className="text-[#94a3b8] block mb-0.5">
                  {t('workouts.summaryModal.weekly')}
                </span>
                <span className="font-bold text-[#e2e8f0] inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
                  {t('workouts.summaryModal.daysValue', {
                    count: routine.targetDays,
                  })}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-[#1a1d20] border border-white/[0.08]">
                <span className="text-[#94a3b8] block mb-0.5">
                  {t('workouts.summaryModal.weeklyStreak')}
                </span>
                <span className="font-bold text-[#00ff66] inline-flex items-center gap-1 tabular-nums">
                  <Flame className="w-3.5 h-3.5" />
                  {t('workouts.summaryModal.streakSessions', {
                    streak: weeklyStreak,
                    count: completedSessionsCount,
                  })}
                </span>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider block mb-1.5">
                {t('workouts.summaryModal.equipments')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {routine.equipments?.map((eq, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded bg-[#1a1d20] border border-white/[0.08] text-xs text-[#e2e8f0]"
                  >
                    {eq}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider block mb-1.5">
                {t('workouts.summaryModal.steps', {
                  count: routine.steps?.length || 0,
                })}
              </span>
              <ol className="space-y-1 text-xs text-[#cbd5e1] list-decimal list-inside max-h-36 overflow-y-auto">
                {routine.steps?.map((st, i) => (
                  <li key={i}>{st}</li>
                ))}
              </ol>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleCopyText}
              className="px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#00ff66]" />
                  <span>{t('workouts.summaryModal.copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#00ff66]" />
                  <span>{t('workouts.summaryModal.copyText')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="px-5 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('workouts.summaryModal.downloadPng')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
