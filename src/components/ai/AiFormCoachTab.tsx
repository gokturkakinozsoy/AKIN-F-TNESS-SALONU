import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EQUIPMENT_LIST } from '../../data/equipment';
import type {
  AiFormCoachResponse,
  DailyQuota,
  LevelType,
} from '../../types/fitness';

interface AiFormCoachTabProps {
  equipmentOrExercise: string;
  onChangeEquipment: (val: string) => void;
  question: string;
  onChangeQuestion: (val: string) => void;
  level: LevelType;
  onChangeLevel: (val: LevelType) => void;
  injuryNote: string;
  onChangeInjuryNote: (val: string) => void;
  isLoading: boolean;
  isLimitReached: boolean;
  quota: DailyQuota;
  errorMsg: string;
  answer: AiFormCoachResponse | null;
  onAsk: () => void;
}

const QUICK_QUESTIONS_TR = [
  'Eklem ağrısı olmadan doğru açı ve tutuş nasıl olmalı?',
  'Nefes ve tempo kontrolü nasıl ayarlanmalı?',
  'En sık yapılan teknik hatalar ve güvenli ağırlık seçimi neler?',
];

const QUICK_QUESTIONS_EN = [
  'What grip and joint alignment avoids joint discomfort?',
  'How should I pace my breathing and tempo?',
  'What are the most common mistakes and safe starting weights?',
];

export default function AiFormCoachTab({
  equipmentOrExercise,
  onChangeEquipment,
  question,
  onChangeQuestion,
  level,
  onChangeLevel,
  injuryNote,
  onChangeInjuryNote,
  isLoading,
  isLimitReached,
  quota,
  errorMsg,
  answer,
  onAsk,
}: AiFormCoachTabProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');
  const quickQuestions = isEn ? QUICK_QUESTIONS_EN : QUICK_QUESTIONS_TR;

  return (
    <div className="space-y-5">
      <div>
        <p className="block text-xs font-semibold text-[#94a3b8] mb-2 uppercase tracking-wider">
          {t('aiModal.coachQuickStationLabel')}
        </p>
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {EQUIPMENT_LIST.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeEquipment(item.name)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                equipmentOrExercise === item.name
                  ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                  : 'bg-[#121416] border-white/10 text-[#94a3b8] hover:text-[#e2e8f0]'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
        <input
          type="text"
          maxLength={100}
          value={equipmentOrExercise}
          onChange={(e) => onChangeEquipment(e.target.value)}
          placeholder={t('aiModal.coachStationPlaceholder')}
          className="w-full bg-[#121416] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:border-[#00ff66] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.coachYourLevel')}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['Başlangıç', 'Orta', 'İleri'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeLevel(lvl)}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                  level === lvl
                    ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                    : 'bg-[#121416] border-white/10 text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {isEn
                  ? lvl === 'Başlangıç'
                    ? 'Beginner'
                    : lvl === 'Orta'
                    ? 'Intermediate'
                    : 'Advanced'
                  : lvl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.coachInjuryLabel')}
          </label>
          <input
            type="text"
            maxLength={240}
            value={injuryNote}
            onChange={(e) => onChangeInjuryNote(e.target.value)}
            placeholder={t('aiModal.coachInjuryPlaceholder')}
            className="w-full bg-[#121416] border border-white/10 rounded-xl px-3.5 py-2 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:border-[#00ff66] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider">
            {t('aiModal.coachQuestionLabel')}
          </label>
          <span className="text-[11px] text-[#64748b]">
            {t('aiModal.coachSampleHint')}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {quickQuestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onChangeQuestion(q)}
              className="px-2.5 py-1 rounded-lg text-[11px] bg-white/[0.04] border border-white/10 text-[#cbd5e1] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer text-left"
            >
              {q}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          maxLength={400}
          value={question}
          onChange={(e) => onChangeQuestion(e.target.value)}
          placeholder={t('aiModal.coachQuestionPlaceholder')}
          className="w-full bg-[#121416] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:border-[#00ff66] focus:outline-none"
        />
      </div>

      <button
        type="button"
        disabled={isLoading || isLimitReached}
        onClick={onAsk}
        className="w-full py-3 px-5 rounded-xl font-semibold text-sm bg-[#00ff66] text-[#121416] hover:bg-[#10b981] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#00ff66]/15"
      >
        {isLoading ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>{t('aiModal.coachAsking')}</span>
          </>
        ) : isLimitReached ? (
          <>
            <AlertTriangle className="w-4 h-4" />
            <span>{t('aiModal.limitBtn')}</span>
          </>
        ) : (
          <>
            <MessageSquareText className="w-4 h-4" />
            <span>{t('aiModal.coachAskBtn', { remaining: quota.remaining })}</span>
          </>
        )}
      </button>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {answer && (
        <div className="mt-4 p-5 rounded-xl bg-[#121416] border border-[#00ff66]/35 space-y-4 animate-in fade-in duration-300">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00ff66] mb-1">
              {t('aiModal.coachSummaryTitle', { topic: equipmentOrExercise })}
            </p>
            <p className="text-sm text-[#e2e8f0] leading-relaxed">
              {answer.summary}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-3.5 rounded-lg bg-[#1a1d20] border border-white/[0.06] space-y-2">
              <p className="text-xs font-semibold text-[#00ff66] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('aiModal.coachCuesTitle')}</span>
              </p>
              <ul className="space-y-1.5 text-xs text-[#cbd5e1] list-disc list-inside">
                {answer.stepByStepCues.map((cue, idx) => (
                  <li key={idx}>{cue}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-lg bg-[#1a1d20] border border-amber-500/20 space-y-2">
              <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                <span>{t('aiModal.coachMistakesTitle')}</span>
              </p>
              <ul className="space-y-1.5 text-xs text-[#cbd5e1] list-disc list-inside">
                {answer.commonMistakesToAvoid.map((mistake, idx) => (
                  <li key={idx}>{mistake}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
              <p className="font-semibold text-sky-300 flex items-center gap-1.5 mb-1">
                <Wind className="w-3.5 h-3.5" />
                <span>{t('aiModal.coachBreathingTitle')}</span>
              </p>
              <p className="text-[#cbd5e1] leading-relaxed">
                {answer.breathingAndTempo}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-red-500/[0.06] border border-red-500/20">
              <p className="font-semibold text-red-300 flex items-center gap-1.5 mb-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{t('aiModal.coachSafetyTitle')}</span>
              </p>
              <p className="text-[#cbd5e1] leading-relaxed">
                {answer.safetyWarning}
              </p>
            </div>
          </div>

          <p className="pt-2 border-t border-white/[0.06] text-[11px] text-amber-300/90 leading-relaxed">
            {answer.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
