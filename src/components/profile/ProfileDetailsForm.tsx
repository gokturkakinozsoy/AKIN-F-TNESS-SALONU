import React from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GoalId, LevelType, UserRole } from '../../types/fitness';

interface ProfileDetailsFormProps {
  userEmail: string;
  userRole: UserRole;
  displayName: string;
  onChangeDisplayName: (value: string) => void;
  goal: GoalId;
  onChangeGoal: (goal: GoalId) => void;
  level: LevelType;
  onChangeLevel: (level: LevelType) => void;
  heightCm: number;
  onChangeHeightCm: (value: number) => void;
  weightKg: number;
  onChangeWeightKg: (value: number) => void;
  weeklyDays: number;
  onChangeWeeklyDays: (value: number) => void;
  loading: boolean;
  saving: boolean;
  saveMessage: string;
  errorMessage: string;
  onSubmit: (e: React.FormEvent) => void;
}

export default function ProfileDetailsForm({
  userEmail,
  userRole,
  displayName,
  onChangeDisplayName,
  goal,
  onChangeGoal,
  level,
  onChangeLevel,
  heightCm,
  onChangeHeightCm,
  weightKg,
  onChangeWeightKg,
  weeklyDays,
  onChangeWeeklyDays,
  loading,
  saving,
  saveMessage,
  errorMessage,
  onSubmit,
}: ProfileDetailsFormProps) {
  const { t } = useTranslation();

  return (
    <div className="lg:col-span-7 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
      <h2 className="text-lg font-semibold text-[#e2e8f0] mb-1">
        {t('profile.detailsTitle')}
      </h2>
      <p className="text-xs text-[#94a3b8] mb-6">
        {t('profile.detailsSubtitle')}
      </p>

      {loading ? (
        <div className="py-8 text-sm text-[#94a3b8]">
          {t('profile.loadingDetails')}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('profile.fullNameLabel')}
              </label>
              <input
                id="profile-name"
                type="text"
                value={displayName}
                onChange={(e) => onChangeDisplayName(e.target.value)}
                maxLength={100}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs font-medium text-[#94a3b8] mb-2"
              >
                {t('profile.registeredEmailLabel')}
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={userEmail}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416]/60 border border-white/[0.06] text-[#94a3b8] text-sm cursor-not-allowed"
              />
            </div>

            <div>
              <label
                htmlFor="profile-role"
                className="block text-xs font-medium text-[#94a3b8] mb-2"
              >
                {t('profile.roleImmutableLabel')}
              </label>
              <input
                id="profile-role"
                type="text"
                disabled
                value={userRole}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416]/60 border border-white/[0.06] text-[#00ff66] font-semibold text-sm cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="profile-goal"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('profile.primaryGoalLabel')}
              </label>
              <select
                id="profile-goal"
                value={goal}
                onChange={(e) => onChangeGoal(e.target.value as GoalId)}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
              >
                <option value="baslangic">{t('profile.goalBaslangic')}</option>
                <option value="kilo-verme">{t('profile.goalKiloVerme')}</option>
                <option value="kas-gelistirme">{t('profile.goalKasGelistirme')}</option>
                <option value="form-koruma">{t('profile.goalFormKoruma')}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="profile-level"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('profile.experienceLevelLabel')}
              </label>
              <select
                id="profile-level"
                value={level}
                onChange={(e) => onChangeLevel(e.target.value as LevelType)}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
              >
                <option value="Başlangıç">{t('equipment.levelBeginner')}</option>
                <option value="Orta">{t('equipment.levelIntermediate')}</option>
                <option value="İleri">{t('equipment.levelAdvanced')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <label
                htmlFor="profile-height"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('profile.heightLabel')}
              </label>
              <input
                id="profile-height"
                type="number"
                min={100}
                max={250}
                value={heightCm}
                onChange={(e) => onChangeHeightCm(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="profile-weight"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('profile.weightLabel')}
              </label>
              <input
                id="profile-weight"
                type="number"
                min={30}
                max={250}
                value={weightKg}
                onChange={(e) => onChangeWeightKg(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="profile-days"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('profile.weeklyTrainingDaysLabel')}
              </label>
              <select
                id="profile-days"
                value={weeklyDays}
                onChange={(e) => onChangeWeeklyDays(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {t('profile.daysPerWeekOption', { count: d })}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMessage && (
            <p className="text-xs font-medium text-amber-400">{errorMessage}</p>
          )}

          {saveMessage && (
            <div className="p-3 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs text-[#00ff66] flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 bg-[#00ff66] text-[#121416] font-semibold text-sm rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? t('common.saving') : t('profile.saveProfileBtn')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
