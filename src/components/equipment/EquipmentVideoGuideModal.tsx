import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Dumbbell,
  Image as ImageIcon,
  Layers,
  MessageSquareText,
  Play,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EquipmentItem, LevelType } from '../../types/fitness';
import { getLocalizedEquipmentItem } from '../../data/equipmentLocalized';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';
import EquipmentDemoPlayer from './EquipmentDemoPlayer';
import MuscleAnatomyDiagram from './MuscleAnatomyDiagram';

interface EquipmentVideoGuideModalProps {
  equipment: EquipmentItem | null;
  isFavorite?: boolean;
  togglingFav?: boolean;
  onToggleFavorite?: (item: EquipmentItem) => void;
  onAskAiFormCoach?: (equipmentName: string) => void;
  onClose: () => void;
}

const LEVELS: LevelType[] = ['Başlangıç', 'Orta', 'İleri'];

const LEVEL_KEY_MAP: Record<LevelType, string> = {
  Başlangıç: 'equipment.levelBeginner',
  Orta: 'equipment.levelIntermediate',
  İleri: 'equipment.levelAdvanced',
};

export default function EquipmentVideoGuideModal({
  equipment,
  isFavorite = false,
  togglingFav = false,
  onToggleFavorite,
  onAskAiFormCoach,
  onClose,
}: EquipmentVideoGuideModalProps) {
  const { t, i18n } = useTranslation();
  const [mediaMode, setMediaMode] = useState<'video' | 'photo'>('video');
  const [formMode, setFormMode] = useState<'correct' | 'incorrect'>('correct');
  const [selectedLevel, setSelectedLevel] = useState<LevelType>('Başlangıç');

  useEffect(() => {
    if (!equipment) return;
    setMediaMode('video');
    setFormMode('correct');
    setSelectedLevel(equipment.level);
  }, [equipment]);

  const modalRef = useAccessibleModal({
    isOpen: Boolean(equipment),
    onClose,
  });

  if (!equipment) return null;

  const localizedEquipment = getLocalizedEquipmentItem(equipment, i18n.language);
  const levelData = localizedEquipment.levelGuides[selectedLevel];
  const localizedSelectedLevel = t(LEVEL_KEY_MAP[selectedLevel]);
  const localizedEquipmentLevel = t(LEVEL_KEY_MAP[localizedEquipment.level]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="equipment-guide-modal-title"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-5xl bg-[#16191c] border border-white/[0.1] rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık Çubuğu */}
        <div className="px-5 sm:px-7 py-4 border-b border-white/[0.08] bg-[#121416] flex items-center justify-between gap-4 shrink-0">
            <div className="min-w-0">
              <div className="text-xs text-[#00ff66] font-medium mb-0.5 truncate">
                {localizedEquipment.zone} · {localizedEquipment.duration} · {t('equipment.recommendedLevel', { level: localizedEquipmentLevel })}
              </div>
              <h2
                id="equipment-guide-modal-title"
                className="text-lg sm:text-xl font-bold text-[#e2e8f0] truncate"
              >
                {t('equipment.videoTechGuideTitle', { name: localizedEquipment.name })}
              </h2>
            </div>

          <div className="flex items-center gap-2 shrink-0">
            {onAskAiFormCoach && (
              <button
                type="button"
                onClick={() => {
                  const eqName = localizedEquipment.name;
                  onClose();
                  onAskAiFormCoach(eqName);
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#1a1d20] text-[#00ff66] border border-[#00ff66]/40 hover:bg-[#00ff66] hover:text-[#121416] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('equipment.askAiFormCoach')}</span>
              </button>
            )}
            {onToggleFavorite && (
              <button
                type="button"
                disabled={togglingFav}
                onClick={() => onToggleFavorite(equipment)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  isFavorite
                    ? 'bg-[#1a1d20] text-[#00ff66] border border-[#00ff66]/50'
                    : 'bg-[#00ff66] text-[#121416] hover:bg-[#10b981]'
                }`}
              >
                <Bookmark
                  className="w-3.5 h-3.5"
                  fill={isFavorite ? 'currentColor' : 'none'}
                />
                <span className="hidden sm:inline">
                  {isFavorite ? t('equipment.savedInFavorites') : t('equipment.addToFavorites')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('equipment.closeGuideAria')}
              className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] hover:border-white/25 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Kaydırılabilir İçerik */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-7">
          {/* Medya Seçici + Video/Fotoğraf + Kas Haritası */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#121416] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setMediaMode('video')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      mediaMode === 'video'
                        ? 'bg-[#00ff66] text-[#121416]'
                        : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{t('equipment.shortDemoVideo')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaMode('photo')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      mediaMode === 'photo'
                        ? 'bg-[#00ff66] text-[#121416]'
                        : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{t('equipment.stationPhoto')}</span>
                  </button>
                </div>
                <span className="text-xs text-[#94a3b8] tabular-nums">
                  {t('equipment.targetSetsPrefix', { sets: localizedEquipment.sets })}
                </span>
              </div>

              {mediaMode === 'video' ? (
                <EquipmentDemoPlayer
                  equipmentName={localizedEquipment.name}
                  motionType={localizedEquipment.videoMotionType}
                  durationLabel={localizedEquipment.videoDurationLabel}
                  formMode={formMode}
                  onFormModeChange={setFormMode}
                />
              ) : (
                <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-white/[0.08] bg-[#121416]">
                  <img
                    src={localizedEquipment.image}
                    alt={localizedEquipment.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#121416] via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-xs text-[#cbd5e1]">
                    {localizedEquipment.howToUse}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <MuscleAnatomyDiagram
                primary={localizedEquipment.muscleActivation.primary}
                secondary={localizedEquipment.muscleActivation.secondary}
                primaryLabels={localizedEquipment.muscleActivation.primaryLabels}
                secondaryLabels={localizedEquipment.muscleActivation.secondaryLabels}
                summary={localizedEquipment.muscleActivation.summary}
              />
            </div>
          </div>

          {/* Başlangıç Ayarları + Güvenli Kullanım */}
          <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#e2e8f0]">
              <SlidersHorizontal className="w-4 h-4 text-[#00ff66]" />
              <span>{t('equipment.setupSettingsTitle')}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {localizedEquipment.setupSteps.map((step, idx) => (
                <div
                  key={step}
                  className="flex items-start gap-3 p-3.5 rounded-xl bg-[#181b1e] border border-white/[0.06]"
                >
                  <span className="w-6 h-6 rounded-md bg-[#00ff66]/15 text-[#00ff66] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <p className="text-xs text-[#cbd5e1] leading-relaxed">{step}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#94a3b8] pt-1">
              <span className="text-[#00ff66] font-semibold">{t('equipment.safetyNoteLabel')} </span>
              {localizedEquipment.safetyTip}
            </p>
          </div>

          {/* Doğru vs Yanlış Hareket Örnekleri */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#121416] border border-[#00ff66]/30 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#00ff66]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{localizedEquipment.techniqueComparison.correctTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMediaMode('video');
                    setFormMode('correct');
                  }}
                  className="text-[11px] font-semibold text-[#00ff66] hover:underline cursor-pointer shrink-0"
                >
                  {t('equipment.watchInVideo')}
                </button>
              </div>
              <ul className="space-y-2 text-xs text-[#cbd5e1]">
                {localizedEquipment.techniqueComparison.correctPoints.map((pt) => (
                  <li key={pt} className="flex items-start gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00ff66] mt-1.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#121416] border border-amber-400/30 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{localizedEquipment.techniqueComparison.incorrectTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMediaMode('video');
                    setFormMode('incorrect');
                  }}
                  className="text-[11px] font-semibold text-amber-300 hover:underline cursor-pointer shrink-0"
                >
                  {t('equipment.watchIncorrectForm')}
                </button>
              </div>
              <ul className="space-y-2 text-xs text-[#cbd5e1]">
                {localizedEquipment.techniqueComparison.incorrectPoints.map((pt) => (
                  <li key={pt} className="flex items-start gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Sık Yapılan Hatalar ve Çözüm Rehberi */}
          <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#e2e8f0]">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>{t('equipment.commonMistakesTitle')}</span>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {localizedEquipment.commonMistakes.map((item) => (
                <div
                  key={item.mistake}
                  className="py-3 first:pt-1 last:pb-0 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
                >
                  <div>
                    <span className="text-[11px] text-amber-300 font-semibold block mb-0.5">
                      {t('equipment.mistakeCol')}
                    </span>
                    <p className="text-[#e2e8f0] font-medium leading-relaxed">
                      {item.mistake}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#94a3b8] font-semibold block mb-0.5">
                      {t('equipment.whyRiskyCol')}
                    </span>
                    <p className="text-[#94a3b8] leading-relaxed">{item.whyRisky}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#00ff66] font-semibold block mb-0.5">
                      {t('equipment.fixCol')}
                    </span>
                    <p className="text-[#cbd5e1] leading-relaxed">{item.fix}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Seviyeye Göre Kullanım Önerileri */}
          <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#e2e8f0]">
                <Dumbbell className="w-4 h-4 text-[#00ff66]" />
                <span>{t('equipment.levelRecommendationsTitle')}</span>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#181b1e] border border-white/10">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelectedLevel(lvl)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      selectedLevel === lvl
                        ? 'bg-[#00ff66] text-[#121416]'
                        : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                    }`}
                  >
                    {t(LEVEL_KEY_MAP[lvl])}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-[#181b1e] border border-white/[0.06]">
                <span className="text-[#94a3b8] block mb-1">{t('equipment.setsRepsLabel')}</span>
                <span className="text-[#e2e8f0] font-semibold tabular-nums">
                  {levelData.setsReps}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-[#181b1e] border border-white/[0.06]">
                <span className="text-[#94a3b8] block mb-1">{t('equipment.tempoLabel')}</span>
                <span className="text-[#e2e8f0] font-semibold tabular-nums">
                  {levelData.tempo}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-[#181b1e] border border-white/[0.06]">
                <span className="text-[#94a3b8] block mb-1">{t('equipment.weightGuidanceLabel')}</span>
                <span className="text-[#e2e8f0] font-semibold">
                  {levelData.weightGuidance}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-[#181b1e] border border-white/[0.06]">
                <span className="text-[#94a3b8] block mb-1">{t('equipment.restLabel')}</span>
                <span className="text-[#e2e8f0] font-semibold tabular-nums">
                  {levelData.rest}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#cbd5e1] bg-[#181b1e] border border-white/[0.06] rounded-lg px-4 py-3">
              <span className="text-[#00ff66] font-semibold">
                {t('equipment.trainerTipPrefix', { level: localizedSelectedLevel })}{' '}
              </span>
              {levelData.tip}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
