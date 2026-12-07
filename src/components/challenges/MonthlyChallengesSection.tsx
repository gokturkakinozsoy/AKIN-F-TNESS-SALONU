import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Heart,
  Lock,
  Plus,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  ChallengeBadgeTier,
  ChallengeMetricType,
  GymCheckInDoc,
  MonthlyChallengeDoc,
  WorkoutLogDoc,
} from '../../types/fitness';
import { useMonthlyChallenges } from '../../hooks/useMonthlyChallenges';
import {
  formatChallengeMetricValue,
  formatChallengeMonthLabel,
  getChallengeTemplateMeta,
} from '../../utils/monthlyChallenges';

interface MonthlyChallengesSectionProps {
  currentUser: User | null;
  isAdmin?: boolean;
  externalLogs?: WorkoutLogDoc[];
  externalCheckIns?: GymCheckInDoc[];
}

function getMetricIcon(metricType: ChallengeMetricType) {
  switch (metricType) {
    case 'gym_days':
      return CalendarDays;
    case 'volume_kg':
      return Dumbbell;
    case 'workout_sessions':
      return Flame;
    case 'active_minutes':
      return Clock;
  }
}

function getTierIconClass(tier: ChallengeBadgeTier): string {
  switch (tier) {
    case 'altin':
      return 'text-amber-300';
    case 'gumus':
      return 'text-slate-300';
    case 'bronz':
      return 'text-orange-300';
  }
}

export default function MonthlyChallengesSection({
  currentUser,
  isAdmin = false,
  externalLogs,
  externalCheckIns,
}: MonthlyChallengesSectionProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const {
    monthKey,
    remainingDays,
    items,
    earnedBadges,
    activeCommunityId,
    setActiveCommunityId,
    communityParticipants,
    communityLoading,
    cheeredKeys,
    busyChallengeId,
    busyCheerKey,
    creatingCustom,
    actionError,
    setActionError,
    handleJoinChallenge,
    handleLeaveChallenge,
    handleCheerParticipant,
    handleCreateCustomChallenge,
  } = useMonthlyChallenges({
    currentUser,
    externalLogs,
    externalCheckIns,
  });

  const [showAdminForm, setShowAdminForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customMetric, setCustomMetric] =
    useState<ChallengeMetricType>('gym_days');
  const [customTarget, setCustomTarget] = useState('15');
  const [customUnit, setCustomUnit] = useState('gün');
  const [customBadgeTitle, setCustomBadgeTitle] = useState('');
  const [customTier, setCustomTier] = useState<ChallengeBadgeTier>('altin');
  const [formError, setFormError] = useState('');

  const monthLabel = formatChallengeMonthLabel(monthKey, locale);

  const resolveTitle = (ch: MonthlyChallengeDoc) => {
    const tpl = getChallengeTemplateMeta(ch.challengeId);
    return tpl ? t(tpl.titleKey, tpl.defaultTitle) : ch.title;
  };

  const resolveDesc = (ch: MonthlyChallengeDoc) => {
    const tpl = getChallengeTemplateMeta(ch.challengeId);
    return tpl ? t(tpl.descriptionKey, tpl.defaultDescription) : ch.description;
  };

  const resolveBadgeTitle = (ch: MonthlyChallengeDoc) => {
    const tpl = getChallengeTemplateMeta(ch.challengeId);
    return tpl ? t(tpl.badgeTitleKey, tpl.defaultBadgeTitle) : ch.badgeTitle;
  };

  const activeCommunityItem = activeCommunityId
    ? items.find((i) => i.challenge.challengeId === activeCommunityId) ?? null
    : null;

  const handleSubmitAdminForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numTarget = Number(customTarget);
    if (
      customTitle.trim().length < 3 ||
      customDesc.trim().length < 5 ||
      customBadgeTitle.trim().length < 2 ||
      !Number.isFinite(numTarget) ||
      numTarget < 1
    ) {
      setFormError(t('challenges.adminForm.validationError'));
      return;
    }

    const ok = await handleCreateCustomChallenge({
      title: customTitle.trim(),
      description: customDesc.trim(),
      metricType: customMetric,
      targetValue: numTarget,
      unitLabel: customUnit.trim() || 'adet',
      badgeTitle: customBadgeTitle.trim(),
      badgeTier: customTier,
    });

    if (ok) {
      setCustomTitle('');
      setCustomDesc('');
      setCustomBadgeTitle('');
      setShowAdminForm(false);
    }
  };

  return (
    <section
      data-testid="monthly-challenges-section"
      aria-label={t('challenges.title')}
      className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 sm:p-6 mb-6"
    >
      {/* Üst Başlık & Ay Metadata */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-medium text-[#00ff66] mb-1">
            {t('challenges.eyebrow')}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#e2e8f0] tracking-wide">
              {t('challenges.title')}
            </h2>
            <span className="text-xs text-[#94a3b8] tabular-nums">
              {t('challenges.metaLine', {
                month: monthLabel,
                days: remainingDays,
                earned: earnedBadges.length,
                total: items.length,
              })}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
            {t('challenges.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.08] text-xs font-semibold text-[#e2e8f0] tabular-nums">
            <Trophy className="w-4 h-4 text-[#00ff66] shrink-0" />
            <span>
              {t('challenges.earnedCountLabel', { count: earnedBadges.length })}
            </span>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAdminForm((prev) => !prev)}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#00ff66]" />
              <span>
                {showAdminForm
                  ? t('challenges.closeFormBtn')
                  : t('challenges.newChallengeBtn')}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Katılımcı Rozetleri Özet Şeridi */}
      <div
        data-testid="earned-badges-strip"
        className="py-3.5 border-b border-white/[0.06] flex flex-wrap items-center gap-x-5 gap-y-2"
      >
        <span className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider">
          {t('challenges.badgesStripTitle')}:
        </span>
        {items.map((item) => {
          const badgeTitle = resolveBadgeTitle(item.challenge);
          const unlocked = item.isJoined && item.isCompleted;
          return (
            <div
              key={`badge-${item.challenge.challengeId}`}
              className={`inline-flex items-center gap-1.5 text-xs ${
                unlocked ? 'text-[#e2e8f0] font-semibold' : 'text-[#64748b]'
              }`}
              title={
                unlocked
                  ? t('challenges.badgeEarned')
                  : t('challenges.badgeLocked')
              }
            >
              {unlocked ? (
                <Award
                  className={`w-4 h-4 shrink-0 ${getTierIconClass(
                    item.challenge.badgeTier
                  )}`}
                />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0 text-[#64748b]" />
              )}
              <span>{badgeTitle}</span>
              {unlocked && (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
              )}
            </div>
          );
        })}
      </div>

      {/* Misafir Kullanıcı Bilgilendirmesi */}
      {!currentUser && (
        <div className="mt-4 p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#cbd5e1]">{t('challenges.loginHint')}</p>
          <button
            type="button"
            onClick={() => navigate('/giris')}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap"
          >
            {t('challenges.loginBtn')}
          </button>
        </div>
      )}

      {/* Hata Mesajı */}
      {actionError && (
        <div
          role="alert"
          className="mt-4 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-3 text-xs text-amber-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="p-1 text-amber-300 hover:text-white cursor-pointer"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Yönetici Özel Challenge Formu */}
      {isAdmin && showAdminForm && (
        <form
          onSubmit={(e) => void handleSubmitAdminForm(e)}
          className="mt-5 p-4 rounded-xl bg-[#121416] border border-white/[0.1] space-y-4"
        >
          <h3 className="text-sm font-bold text-[#e2e8f0]">
            {t('challenges.adminForm.title')}
          </h3>

          {formError && (
            <p className="text-xs text-amber-300" role="alert">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="challenge-custom-title"
                className="block text-xs text-[#94a3b8] mb-1"
              >
                {t('challenges.adminForm.nameLabel')}
              </label>
              <input
                id="challenge-custom-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={t('challenges.adminForm.namePlaceholder')}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="challenge-custom-badge"
                className="block text-xs text-[#94a3b8] mb-1"
              >
                {t('challenges.adminForm.badgeTitleLabel')}
              </label>
              <input
                id="challenge-custom-badge"
                type="text"
                value={customBadgeTitle}
                onChange={(e) => setCustomBadgeTitle(e.target.value)}
                placeholder={t('challenges.adminForm.badgeTitlePlaceholder')}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="challenge-custom-desc"
                className="block text-xs text-[#94a3b8] mb-1"
              >
                {t('challenges.adminForm.descLabel')}
              </label>
              <input
                id="challenge-custom-desc"
                type="text"
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder={t('challenges.adminForm.descPlaceholder')}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="challenge-custom-metric"
                className="block text-xs text-[#94a3b8] mb-1"
              >
                {t('challenges.adminForm.metricLabel')}
              </label>
              <select
                id="challenge-custom-metric"
                value={customMetric}
                onChange={(e) => {
                  const val = e.target.value as ChallengeMetricType;
                  setCustomMetric(val);
                  if (val === 'gym_days') setCustomUnit('gün');
                  else if (val === 'volume_kg') setCustomUnit('kg');
                  else if (val === 'workout_sessions') setCustomUnit('seans');
                  else setCustomUnit('dk');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
              >
                <option value="gym_days">
                  {t('challenges.metrics.gym_days')}
                </option>
                <option value="volume_kg">
                  {t('challenges.metrics.volume_kg')}
                </option>
                <option value="workout_sessions">
                  {t('challenges.metrics.workout_sessions')}
                </option>
                <option value="active_minutes">
                  {t('challenges.metrics.active_minutes')}
                </option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label
                  htmlFor="challenge-custom-target"
                  className="block text-xs text-[#94a3b8] mb-1"
                >
                  {t('challenges.adminForm.targetLabel')}
                </label>
                <input
                  id="challenge-custom-target"
                  type="number"
                  min={1}
                  max={1000000}
                  value={customTarget}
                  onChange={(e) => setCustomTarget(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="challenge-custom-unit"
                  className="block text-xs text-[#94a3b8] mb-1"
                >
                  {t('challenges.adminForm.unitLabel')}
                </label>
                <input
                  id="challenge-custom-unit"
                  type="text"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="challenge-custom-tier"
                  className="block text-xs text-[#94a3b8] mb-1"
                >
                  {t('challenges.adminForm.tierLabel')}
                </label>
                <select
                  id="challenge-custom-tier"
                  value={customTier}
                  onChange={(e) =>
                    setCustomTier(e.target.value as ChallengeBadgeTier)
                  }
                  className="w-full min-h-[44px] px-2.5 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                >
                  <option value="altin">{t('challenges.tiers.altin')}</option>
                  <option value="gumus">{t('challenges.tiers.gumus')}</option>
                  <option value="bronz">{t('challenges.tiers.bronz')}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creatingCustom}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50"
            >
              {creatingCustom
                ? t('challenges.adminForm.submittingBtn')
                : t('challenges.adminForm.submitBtn')}
            </button>
          </div>
        </form>
      )}

      {/* Aylık Challenge Kartları */}
      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => {
          const { challenge, isJoined, currentValue, progressPct, isCompleted } =
            item;
          const Icon = getMetricIcon(challenge.metricType);
          const titleText = resolveTitle(challenge);
          const descText = resolveDesc(challenge);
          const badgeTitle = resolveBadgeTitle(challenge);
          const isBusy = busyChallengeId === challenge.challengeId;
          const isCommunityOpen = activeCommunityId === challenge.challengeId;
          const formattedCurrent = formatChallengeMetricValue(
            currentValue,
            challenge.metricType,
            challenge.unitLabel,
            locale
          );
          const formattedTarget = formatChallengeMetricValue(
            challenge.targetValue,
            challenge.metricType,
            challenge.unitLabel,
            locale
          );

          return (
            <article
              key={challenge.challengeId}
              data-testid={`challenge-card-${challenge.challengeId}`}
              className={`p-4 sm:p-5 rounded-xl bg-[#121416] border transition-colors flex flex-col justify-between gap-4 ${
                isJoined && isCompleted
                  ? 'border-[#00ff66]/45'
                  : 'border-white/[0.08]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#1a1d20] border border-white/[0.08] flex items-center justify-center text-[#00ff66] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-bold text-[#e2e8f0] leading-snug">
                        {titleText}
                      </h3>
                      <p className="text-[11px] text-[#94a3b8] mt-0.5 tabular-nums">
                        {t(`challenges.metrics.${challenge.metricType}`)} ·{' '}
                        {t('challenges.participantsCount', {
                          count: challenge.participantsCount,
                        })}{' '}
                        ·{' '}
                        {t('challenges.completedCount', {
                          count: challenge.completedCount,
                        })}
                      </p>
                    </div>
                  </div>

                  {isJoined && isCompleted && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00ff66] shrink-0 whitespace-nowrap">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('challenges.badgeEarned')}</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#cbd5e1] mt-3 leading-relaxed">
                  {descText}
                </p>

                {/* İlerleme Çubuğu */}
                <div className="mt-4">
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5 tabular-nums">
                    <span className="font-semibold text-[#e2e8f0]">
                      {formattedCurrent} / {formattedTarget}
                    </span>
                    <span
                      className={`font-bold ${
                        isCompleted ? 'text-[#00ff66]' : 'text-[#cbd5e1]'
                      }`}
                    >
                      %{progressPct}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCompleted ? 'bg-[#00ff66]' : 'bg-[#00ff66]/80'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Hedef Rozet Bilgisi */}
                <div className="mt-3 flex items-center gap-2 text-xs text-[#94a3b8]">
                  <Award
                    className={`w-4 h-4 shrink-0 ${
                      isJoined && isCompleted
                        ? getTierIconClass(challenge.badgeTier)
                        : 'text-[#64748b]'
                    }`}
                  />
                  <span
                    className={
                      isJoined && isCompleted
                        ? 'text-[#e2e8f0] font-semibold'
                        : 'text-[#94a3b8]'
                    }
                  >
                    {badgeTitle}
                  </span>
                  <span className="text-[#64748b]">·</span>
                  <span className="text-[11px] text-[#94a3b8]">
                    {t(`challenges.tiers.${challenge.badgeTier}`)}
                  </span>
                </div>
              </div>

              {/* Kart Alt Eylem Satırı */}
              <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                {isJoined ? (
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00ff66]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('challenges.joinedLabel')}</span>
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleLeaveChallenge(challenge.challengeId)
                      }
                      className="min-h-[44px] px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#cbd5e1] hover:border-red-400/50 hover:text-red-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      {isBusy
                        ? t('challenges.leavingBtn')
                        : t('challenges.leaveBtn')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleJoinChallenge(item)}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {isBusy
                      ? t('challenges.joiningBtn')
                      : t('challenges.joinBtn')}
                  </button>
                )}

                <button
                  type="button"
                  aria-expanded={isCommunityOpen}
                  onClick={() =>
                    setActiveCommunityId(
                      isCommunityOpen ? null : challenge.challengeId
                    )
                  }
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isCommunityOpen
                      ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                      : 'bg-[#1a1d20] border-white/[0.1] text-[#e2e8f0] hover:border-[#00ff66]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {t('challenges.microCommunityBtn', {
                      count: Math.max(
                        challenge.participantsCount,
                        isCommunityOpen ? communityParticipants.length : 0
                      ),
                    })}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Mikro Topluluk Paneli */}
      {activeCommunityItem && (
        <div
          data-testid="micro-community-panel"
          className="mt-5 p-4 sm:p-5 rounded-xl bg-[#121416] border border-[#00ff66]/35"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-[#00ff66] shrink-0" />
              <h3 className="text-sm font-bold text-[#e2e8f0] truncate">
                {t('challenges.microCommunityTitle', {
                  title: resolveTitle(activeCommunityItem.challenge),
                })}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveCommunityId(null)}
              aria-label={t('challenges.closeCommunityAria')}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {communityLoading && communityParticipants.length === 0 ? (
            <p className="py-5 text-xs text-[#94a3b8]">
              {t('challenges.loadingParticipants')}
            </p>
          ) : communityParticipants.length === 0 ? (
            <p className="py-5 text-xs text-[#94a3b8]">
              {t('challenges.emptyParticipants')}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-white/[0.06]">
              {communityParticipants.map((participant, index) => {
                const isSelf = Boolean(
                  currentUser && participant.userId === currentUser.uid
                );
                const cheerKey = `${participant.challengeId}:${participant.userId}`;
                const hasCheered = cheeredKeys.includes(cheerKey);
                const isCheering = busyCheerKey === cheerKey;
                const displayCheers =
                  participant.cheersCount +
                  (hasCheered && participant.cheersCount === 0 ? 1 : 0);

                return (
                  <div
                    key={participant.userId}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            index === 0 ? 'text-[#00ff66]' : 'text-[#94a3b8]'
                          }`}
                        >
                          #{index + 1}
                        </span>
                        <span className="text-sm font-semibold text-[#e2e8f0] truncate">
                          {participant.displayName}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] font-semibold text-[#00ff66]">
                            ({t('challenges.youTag')})
                          </span>
                        )}
                        {participant.isCompleted && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                            <Award className="w-3.5 h-3.5" />
                            <span>{t('challenges.badgeEarned')}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#94a3b8] mt-1 tabular-nums">
                        {formatChallengeMetricValue(
                          participant.currentValue,
                          activeCommunityItem.challenge.metricType,
                          activeCommunityItem.challenge.unitLabel,
                          locale
                        )}{' '}
                        / {activeCommunityItem.challenge.targetValue}{' '}
                        {activeCommunityItem.challenge.unitLabel} · %
                        {participant.progressPct} ·{' '}
                        {t('challenges.cheersCount', { count: displayCheers })}
                      </p>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        disabled={hasCheered || isCheering}
                        onClick={() =>
                          void handleCheerParticipant(
                            participant.challengeId,
                            participant.userId
                          )
                        }
                        className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:cursor-default ${
                          hasCheered
                            ? 'bg-[#00ff66]/15 border-[#00ff66]/45 text-[#00ff66]'
                            : 'bg-[#1a1d20] border-white/[0.1] text-[#e2e8f0] hover:border-[#00ff66]'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            hasCheered ? 'fill-current' : ''
                          }`}
                        />
                        <span>
                          {hasCheered
                            ? t('challenges.cheeredBtn')
                            : t('challenges.cheerBtn')}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
