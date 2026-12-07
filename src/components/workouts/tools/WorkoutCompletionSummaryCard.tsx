import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Flame,
  RectangleVertical,
  Share2,
  Square,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  canvasToPngBlob,
  downloadCanvasPng,
  renderWorkoutSummaryCardCanvas,
  type SummaryCardCanvasLabels,
  type SummaryCardFormat,
  type WorkoutSummaryCardData,
} from '../../../utils/gymTools';
import { notifyToast } from '../../../utils/toast';

interface WorkoutCompletionSummaryCardProps {
  data: WorkoutSummaryCardData;
  isJustFinished?: boolean;
  onClose: () => void;
}

export default function WorkoutCompletionSummaryCard({
  data,
  isJustFinished = true,
  onClose,
}: WorkoutCompletionSummaryCardProps) {
  const { t, i18n } = useTranslation();
  const [format, setFormat] = useState<SummaryCardFormat>('story');
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);

  const canvasLabels: SummaryCardCanvasLabels = useMemo(
    () => ({
      brandTitle: t('workouts.tools.completionCard.canvasBrand'),
      eyebrow: t('workouts.tools.completionCard.canvasEyebrow'),
      durationLabel: t('workouts.tools.completionCard.durationLabel'),
      setsLabel: t('workouts.tools.completionCard.setsLabel'),
      volumeLabel: t('workouts.tools.completionCard.volumeLabel'),
      oneRmLabel: t('workouts.tools.completionCard.oneRmLabel'),
      highlightsLabel: t('workouts.tools.completionCard.highlightsLabel'),
      supersetTag: t('workouts.tools.setLogger.modeSuperset'),
      dropsetTag: t('workouts.tools.setLogger.modeDropset'),
      streakText: data.weeklyStreak
        ? t('workouts.tools.completionCard.streakLine', {
            count: data.weeklyStreak,
          })
        : '',
      footerSite: 'akinfitness.app',
      minShort: t('common.minShort'),
    }),
    [data.weeklyStreak, t]
  );

  const buildShareText = () => {
    const lines: string[] = [
      `🏋️ ${data.title} (${data.performedDate})`,
      `📍 ${t('brand.fullName')} · ${data.categoryLabel} · ${data.muscleLabel}`,
      `⏱️ ${data.durationMin} ${t('common.minShort')} · ${data.completedSets} set · ${data.totalVolumeKg.toLocaleString(i18n.language.startsWith('en') ? 'en-US' : 'tr-TR')} kg`,
    ];
    if (data.bestEstimated1RM > 0) {
      lines.push(`💪 ${t('workouts.tools.completionCard.oneRmLabel')}: ${data.bestEstimated1RM} kg`);
    }
    if (data.supersetCount > 0 || data.dropsetCount > 0) {
      lines.push(
        `⚡ ${t('workouts.tools.setLogger.modeSuperset')}: ${data.supersetCount} · ${t('workouts.tools.setLogger.modeDropset')}: ${data.dropsetCount}`
      );
    }
    if (data.highlightLines.length > 0) {
      lines.push('', ...data.highlightLines.slice(0, 5).map((l) => `• ${l}`));
    }
    return lines.join('\n');
  };

  const getSafeFilename = () => {
    const slug = data.title
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9ğüşöçı]+/gi, '-')
      .replace(/^-+|-+$/g, '');
    return `${slug || 'antrenman'}-${format}-${data.performedDate}.png`;
  };

  const handleDownloadPng = () => {
    const canvas = renderWorkoutSummaryCardCanvas(data, format, canvasLabels);
    downloadCanvasPng(canvas, getSafeFilename());
    notifyToast.success(t('workouts.tools.completionCard.downloadedToast'));
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore blocked clipboard in headless contexts
    }
  };

  const handleShareCard = async () => {
    setSharing(true);
    try {
      const shareText = buildShareText();
      const canvas = renderWorkoutSummaryCardCanvas(data, format, canvasLabels);
      const blob = await canvasToPngBlob(canvas);
      const nav = navigator as Navigator & {
        canShare?: (d: ShareData) => boolean;
      };

      if (blob && typeof File !== 'undefined') {
        const file = new File([blob], getSafeFilename(), { type: 'image/png' });
        if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
          await nav.share({
            title: data.title,
            text: shareText,
            files: [file],
          });
          setSharing(false);
          return;
        }
      }

      if (nav.share) {
        await nav.share({
          title: data.title,
          text: shareText,
        });
        setSharing(false);
        return;
      }

      await handleCopyText();
      handleDownloadPng();
    } catch {
      await handleCopyText();
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="workout-completion-summary-card">
      {/* Başarı Üst Banner + Format Seçici */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isJustFinished && (
            <div className="w-9 h-9 rounded-xl bg-[#00ff66]/15 border border-[#00ff66]/40 flex items-center justify-center text-[#00ff66] shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          )}
          <div>
            <h3 className="text-base font-bold text-[#e2e8f0]">
              {isJustFinished
                ? t('workouts.tools.completionCard.finishedTitle')
                : t('workouts.tools.completionCard.historyTitle')}
            </h3>
            <p className="text-xs text-[#94a3b8]">
              {t('workouts.tools.completionCard.subtitle')}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label={t('workouts.tools.completionCard.formatGroupAria')}
          className="inline-flex rounded-lg bg-[#121416] border border-white/[0.08] p-0.5"
        >
          <button
            type="button"
            aria-pressed={format === 'story'}
            onClick={() => setFormat('story')}
            className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              format === 'story'
                ? 'bg-[#00ff66] text-[#121416]'
                : 'text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            <RectangleVertical className="w-3.5 h-3.5" />
            <span>{t('workouts.tools.completionCard.storyFormat')}</span>
          </button>
          <button
            type="button"
            aria-pressed={format === 'square'}
            onClick={() => setFormat('square')}
            className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              format === 'square'
                ? 'bg-[#00ff66] text-[#121416]'
                : 'text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            <span>{t('workouts.tools.completionCard.squareFormat')}</span>
          </button>
        </div>
      </div>

      {/* Canlı Kart Önizlemesi */}
      <div className="flex justify-center">
        <div
          data-format={format}
          className={`w-full rounded-2xl bg-[#121416] border border-[#00ff66]/35 p-5 sm:p-6 space-y-4 transition-all ${
            format === 'story' ? 'max-w-[360px]' : 'max-w-[520px]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[#00ff66]">
              {t('workouts.tools.completionCard.canvasBrand')}
            </span>
            <span className="text-[#94a3b8] tabular-nums">
              {data.performedDate}
            </span>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-[#38bdf8]">
              {data.categoryLabel} · {data.muscleLabel}
            </p>
            <h4 className="font-display text-2xl font-bold text-[#e2e8f0] mt-0.5 leading-tight">
              {data.title}
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
            <div className="p-3 rounded-xl bg-[#181b1e] border border-white/[0.06]">
              <span className="text-[11px] text-[#94a3b8] block">
                {t('workouts.tools.completionCard.durationLabel')}
              </span>
              <span className="text-lg font-bold text-[#e2e8f0]">
                {data.durationMin} {t('common.minShort')}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#181b1e] border border-white/[0.06]">
              <span className="text-[11px] text-[#94a3b8] block">
                {t('workouts.tools.completionCard.setsLabel')}
              </span>
              <span className="text-lg font-bold text-[#00ff66]">
                {data.completedSets}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#181b1e] border border-white/[0.06]">
              <span className="text-[11px] text-[#94a3b8] block">
                {t('workouts.tools.completionCard.volumeLabel')}
              </span>
              <span className="text-lg font-bold text-[#38bdf8]">
                {data.totalVolumeKg.toLocaleString('tr-TR')} kg
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#181b1e] border border-white/[0.06]">
              <span className="text-[11px] text-[#94a3b8] block">
                {t('workouts.tools.completionCard.oneRmLabel')}
              </span>
              <span className="text-lg font-bold text-[#00ff66]">
                {data.bestEstimated1RM > 0
                  ? `${data.bestEstimated1RM} kg`
                  : `${data.heaviestWeightKg} kg`}
              </span>
            </div>
          </div>

          {(data.supersetCount > 0 || data.dropsetCount > 0) && (
            <div className="text-xs font-semibold text-[#38bdf8] tabular-nums">
              {data.supersetCount > 0 && (
                <span>
                  {t('workouts.tools.setLogger.modeSuperset')}:{' '}
                  {data.supersetCount}
                </span>
              )}
              {data.supersetCount > 0 && data.dropsetCount > 0 && (
                <span className="mx-2 text-[#94a3b8]" aria-hidden="true">
                  ·
                </span>
              )}
              {data.dropsetCount > 0 && (
                <span className="text-amber-300">
                  {t('workouts.tools.setLogger.modeDropset')}:{' '}
                  {data.dropsetCount}
                </span>
              )}
            </div>
          )}

          {data.highlightLines.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-semibold text-[#94a3b8] block">
                {t('workouts.tools.completionCard.highlightsLabel')}
              </span>
              <ul className="space-y-1 text-xs text-[#cbd5e1] tabular-nums">
                {data.highlightLines
                  .slice(0, format === 'story' ? 5 : 3)
                  .map((line, i) => (
                    <li
                      key={i}
                      className="px-2.5 py-1.5 rounded-lg bg-[#181b1e] border border-white/[0.05] truncate"
                    >
                      {line}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px]">
            {data.weeklyStreak && data.weeklyStreak > 0 ? (
              <span className="text-[#00ff66] font-semibold inline-flex items-center gap-1 tabular-nums">
                <Flame className="w-3.5 h-3.5" />
                {t('workouts.tools.completionCard.streakLine', {
                  count: data.weeklyStreak,
                })}
              </span>
            ) : (
              <span className="text-[#94a3b8]">{t('brand.fullName')}</span>
            )}
            <span className="text-[#94a3b8]">akinfitness.app</span>
          </div>
        </div>
      </div>

      {/* İndirme ve Paylaşım Butonları */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] hover:border-white/25 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>{t('common.close')}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer"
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
            disabled={sharing}
            onClick={() => void handleShareCard()}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#121416] border border-[#38bdf8]/40 text-[#38bdf8] hover:bg-[#38bdf8]/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t('workouts.tools.completionCard.shareBtn')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {format === 'story'
                ? t('workouts.tools.completionCard.downloadStoryPng')
                : t('workouts.tools.completionCard.downloadSquarePng')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
