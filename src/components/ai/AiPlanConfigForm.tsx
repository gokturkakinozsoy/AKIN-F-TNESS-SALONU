import React from 'react';
import { AlertTriangle, History, RefreshCw, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DailyQuota, GoalId, LevelType } from '../../types/fitness';

interface AiPlanConfigFormProps {
  goal: GoalId;
  onChangeGoal: (goal: GoalId) => void;
  level: LevelType;
  onChangeLevel: (level: LevelType) => void;
  durationMin: number;
  onChangeDurationMin: (duration: number) => void;
  targetDays: number;
  onChangeTargetDays: (days: number) => void;
  ageInput: string;
  onChangeAgeInput: (age: string) => void;
  focusArea: string;
  onChangeFocusArea: (area: string) => void;
  injuryConstraint: string;
  onChangeInjuryConstraint: (constraint: string) => void;
  extraNotes: string;
  onChangeExtraNotes: (notes: string) => void;
  useHistoryContext?: boolean;
  onChangeUseHistoryContext?: (enabled: boolean) => void;
  historyStats?: {
    totalSessions: number;
    topRecordLabel?: string;
    latestWeightKg?: number;
  };
  isLoading: boolean;
  isLimitReached: boolean;
  quota: DailyQuota;
  errorMsg: string;
  onGenerate: () => void;
}

export default function AiPlanConfigForm({
  goal,
  onChangeGoal,
  level,
  onChangeLevel,
  durationMin,
  onChangeDurationMin,
  targetDays,
  onChangeTargetDays,
  ageInput,
  onChangeAgeInput,
  focusArea,
  onChangeFocusArea,
  injuryConstraint,
  onChangeInjuryConstraint,
  extraNotes,
  onChangeExtraNotes,
  useHistoryContext = true,
  onChangeUseHistoryContext,
  historyStats,
  isLoading,
  isLimitReached,
  quota,
  errorMsg,
  onGenerate,
}: AiPlanConfigFormProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');
  const hasHistory = (historyStats?.totalSessions ?? 0) > 0;

  return (
    <>
      {isLimitReached && (
        <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 animate-in fade-in duration-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
            <div className="text-xs sm:text-sm space-y-1">
              <p className="font-bold text-amber-200">
                {t('aiModal.limitTitle')}
              </p>
              <p className="text-amber-300/90 leading-relaxed">
                {t('aiModal.limitDesc')}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.goalLabel')}
          </label>
          <select
            value={goal}
            onChange={(e) => onChangeGoal(e.target.value as GoalId)}
            className="w-full bg-[#121416] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
          >
            <option value="baslangic">
              {isEn ? 'Just Starting Out (Base Adaptation)' : 'Spora Yeni Başlıyorum (Temel Adaptasyon)'}
            </option>
            <option value="kilo-verme">
              {isEn ? 'Fat Loss & Conditioning (Cardio)' : 'Yağ Yakımı & Kondisyon (Kalori/Kardiyo)'}
            </option>
            <option value="kas-gelistirme">
              {isEn ? 'Muscle Growth & Strength (Hypertrophy)' : 'Kas Gelişimi & Kuvvet (Hipertrofi)'}
            </option>
            <option value="form-koruma">
              {isEn ? 'Fitness & Tone (Full Body)' : 'Form Koruma & Zindelik (Tüm Vücut)'}
            </option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.levelLabel')}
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
            {t('aiModal.durationLabel')}{' '}
            <span className="text-[#00ff66] font-bold tabular-nums">
              {t('aiModal.minutes', { count: durationMin })}
            </span>
          </label>
          <input
            type="range"
            min={20}
            max={90}
            step={5}
            value={durationMin}
            onChange={(e) => onChangeDurationMin(Number(e.target.value))}
            className="w-full accent-[#00ff66] bg-[#121416] rounded-lg h-2 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-[#94a3b8] mt-1">
            <span>20 {t('classes.minutesUnit')}</span>
            <span>45 {t('classes.minutesUnit')}</span>
            <span>90 {t('classes.minutesUnit')}</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.focusAreaLabel')}
          </label>
          <select
            value={focusArea}
            onChange={(e) => onChangeFocusArea(e.target.value)}
            className="w-full bg-[#121416] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
          >
            <option value="Tüm Vücut (Full Body)">
              {isEn ? 'Full Body' : 'Tüm Vücut (Full Body)'}
            </option>
            <option value="Göğüs ve Arka Kol (İtiş)">
              {isEn ? 'Chest & Triceps (Push)' : 'Göğüs & Arka Kol (İtiş)'}
            </option>
            <option value="Sırt ve Ön Kol (Çekiş)">
              {isEn ? 'Back & Biceps (Pull)' : 'Sırt & Ön Kol (Çekiş)'}
            </option>
            <option value="Bacak ve Kalça (Alt Gövde)">
              {isEn ? 'Legs & Glutes (Lower Body)' : 'Bacak & Kalça (Alt Gövde)'}
            </option>
            <option value="Omuz ve Karın / Core">
              {isEn ? 'Shoulders & Core' : 'Omuz & Karın / Core'}
            </option>
            <option value="Kardiyo & Fonksiyonel Dayanıklılık">
              {isEn ? 'Cardio & Functional Endurance' : 'Kardiyo & Fonksiyonel Dayanıklılık'}
            </option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.weeklyFreqLabel')}{' '}
            <span className="text-[#00ff66] font-bold tabular-nums">
              {t('aiModal.daysValue', { count: targetDays })}
            </span>
          </label>
          <div className="grid grid-cols-7 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => onChangeTargetDays(day)}
                className={`py-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer tabular-nums ${
                  targetDays === day
                    ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                    : 'bg-[#121416] border-white/10 text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {day}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.ageLabel')}
          </label>
          <input
            type="number"
            min={13}
            max={95}
            step={1}
            placeholder={t('aiModal.agePlaceholder')}
            value={ageInput}
            onChange={(e) => onChangeAgeInput(e.target.value)}
            className="w-full bg-[#121416] border border-white/10 rounded-xl px-3.5 py-2 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:border-[#00ff66] focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-4 mb-5">
        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.injuryLabel')}
          </label>
          <input
            type="text"
            maxLength={300}
            placeholder={t('aiModal.injuryPlaceholder')}
            value={injuryConstraint}
            onChange={(e) => onChangeInjuryConstraint(e.target.value)}
            className="w-full bg-[#121416] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:border-[#00ff66] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
            {t('aiModal.extraNotesLabel')}
          </label>
          <input
            type="text"
            maxLength={300}
            placeholder={t('aiModal.extraNotesPlaceholder')}
            value={extraNotes}
            onChange={(e) => onChangeExtraNotes(e.target.value)}
            className="w-full bg-[#121416] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:border-[#00ff66] focus:outline-none"
          />
        </div>

        {onChangeUseHistoryContext && (
          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
              hasHistory && useHistoryContext
                ? 'bg-[#00ff66]/[0.06] border-[#00ff66]/30'
                : 'bg-[#121416] border-white/[0.08]'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(hasHistory && useHistoryContext)}
              disabled={!hasHistory}
              onChange={(e) => onChangeUseHistoryContext(e.target.checked)}
              className="mt-0.5 accent-[#00ff66] w-4 h-4 rounded cursor-pointer disabled:opacity-40"
            />
            <div className="flex-1 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#e2e8f0]">
                <History className="w-3.5 h-3.5 text-[#00ff66]" />
                <span>{t('aiModal.useHistoryLabel')}</span>
              </div>
              {hasHistory ? (
                <p className="text-[#94a3b8] mt-1 tabular-nums">
                  {historyStats?.totalSessions} {t('workouts.sessionsWord')}
                  {historyStats?.topRecordLabel
                    ? ` · PR: ${historyStats.topRecordLabel}`
                    : ''}
                  {historyStats?.latestWeightKg
                    ? ` · ${historyStats.latestWeightKg} kg`
                    : ''}
                </p>
              ) : (
                <p className="text-[#64748b] mt-1">
                  {t('aiModal.useHistoryEmpty')}
                </p>
              )}
            </div>
          </label>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={isLoading || isLimitReached}
          onClick={onGenerate}
          className="flex-1 py-3 px-5 rounded-xl font-semibold text-sm bg-[#00ff66] text-[#121416] hover:bg-[#10b981] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#00ff66]/15"
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>{t('aiModal.generating')}</span>
            </>
          ) : isLimitReached ? (
            <>
              <AlertTriangle className="w-4 h-4" />
              <span>{t('aiModal.limitBtn')}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{t('aiModal.generateBtn', { remaining: quota.remaining })}</span>
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div className="mt-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </>
  );
}
