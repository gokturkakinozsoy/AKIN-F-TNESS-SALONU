import React, { useState } from 'react';
import {
  Calendar,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  MembershipStatus,
  UserMembershipDoc,
} from '../../types/fitness';
import {
  formatCurrencyTry,
  formatTurkishDate,
} from '../../utils/membershipHelpers';

interface CurrentMembershipStatusCardProps {
  membership: UserMembershipDoc | null;
  membershipLoading: boolean;
  effectiveStatus: MembershipStatus | 'yok';
  daysRemaining: number;
  busyAction: boolean;
  onScrollToPackages: () => void;
  onFreezeSubmit: (reason: string) => Promise<void>;
  onUnfreeze: () => Promise<void>;
}

export default function CurrentMembershipStatusCard({
  membership,
  membershipLoading,
  effectiveStatus,
  daysRemaining,
  busyAction,
  onScrollToPackages,
  onFreezeSubmit,
  onUnfreeze,
}: CurrentMembershipStatusCardProps) {
  const { t } = useTranslation();
  const [freezeReasonInput, setFreezeReasonInput] = useState('');
  const [showFreezeForm, setShowFreezeForm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onFreezeSubmit(freezeReasonInput);
    setShowFreezeForm(false);
    setFreezeReasonInput('');
  };

  return (
    <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#00ff66]">
            {t('membership.statusLabel')}
          </p>
          <h2 className="font-display text-xl font-bold text-[#e2e8f0] mt-0.5">
            {membershipLoading
              ? t('common.loading')
              : membership
              ? membership.packageName
              : t('membership.noMembershipYet')}
          </h2>
        </div>

        {membership && (
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded border ${
              effectiveStatus === 'aktif'
                ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/30'
                : effectiveStatus === 'dondurulmuş'
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                : 'bg-red-500/15 text-red-300 border-red-500/30'
            }`}
          >
            {effectiveStatus === 'aktif'
              ? t('membership.statusActive')
              : effectiveStatus === 'dondurulmuş'
              ? t('membership.statusFrozen')
              : t('membership.statusExpired')}
          </span>
        )}
      </div>

      {membership ? (
        <>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-3.5">
              <p className="text-[#94a3b8] mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
                <span>{t('membership.startDate')}</span>
              </p>
              <p className="font-semibold text-[#e2e8f0] tabular-nums">
                {formatTurkishDate(membership.startDate)}
              </p>
            </div>
            <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-3.5">
              <p className="text-[#94a3b8] mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
                <span>{t('membership.endDate')}</span>
              </p>
              <p className="font-semibold text-[#e2e8f0] tabular-nums">
                {formatTurkishDate(membership.endDate)}
              </p>
            </div>
          </div>

          <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#94a3b8]">{t('membership.remainingDays')}</p>
              <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums mt-0.5">
                {t('membership.daysCount', {
                  count: effectiveStatus === 'süresi dolmuş' ? 0 : daysRemaining,
                })}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#94a3b8]">{t('membership.packagePrice')}</p>
              <p className="font-display text-lg font-bold text-[#00ff66] tabular-nums mt-0.5">
                {formatCurrencyTry(membership.priceTry)}
              </p>
            </div>
          </div>

          {membership.status === 'dondurulmuş' && (
            <div className="p-3.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-xs text-sky-200 space-y-1">
              <p className="font-semibold">
                {t('membership.frozenOn', {
                  date: formatTurkishDate(membership.frozenAt),
                })}
              </p>
              {membership.freezeReason && (
                <p className="text-sky-200/80">
                  {t('membership.freezeReasonLabel', {
                    reason: membership.freezeReason,
                  })}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onScrollToPackages}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('membership.renewExtendBtn')}</span>
            </button>

            {effectiveStatus === 'aktif' && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setShowFreezeForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg bg-[#121416] text-sky-300 border border-sky-500/30 hover:bg-sky-500/10 transition-colors cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>{t('membership.freezeBtn')}</span>
              </button>
            )}

            {effectiveStatus === 'dondurulmuş' && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void onUnfreeze()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg bg-[#121416] text-[#00ff66] border border-[#00ff66]/30 hover:bg-[#00ff66]/10 transition-colors cursor-pointer"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>{t('membership.activateBtn')}</span>
              </button>
            )}
          </div>

          {showFreezeForm && effectiveStatus === 'aktif' && (
            <form
              onSubmit={handleSubmit}
              className="p-4 rounded-lg bg-[#121416] border border-white/[0.08] space-y-3"
            >
              <label
                htmlFor="freeze-reason"
                className="block text-xs font-medium text-[#e2e8f0]"
              >
                {t('membership.freezeReasonPrompt')}
              </label>
              <input
                id="freeze-reason"
                type="text"
                maxLength={200}
                value={freezeReasonInput}
                onChange={(e) => setFreezeReasonInput(e.target.value)}
                placeholder={t('membership.freezeReasonPlaceholder')}
                className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFreezeForm(false)}
                  className="px-3 py-1.5 text-xs text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-sky-500 text-[#121416] hover:bg-sky-400 transition-colors cursor-pointer"
                >
                  {t('membership.confirmFreezeBtn')}
                </button>
              </div>
            </form>
          )}
        </>
      ) : (
        <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-5 space-y-3">
          <p className="text-sm text-[#94a3b8] leading-relaxed">
            {t('membership.noActiveDesc')}
          </p>
          <button
            type="button"
            onClick={onScrollToPackages}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('membership.browsePackagesBtn')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
