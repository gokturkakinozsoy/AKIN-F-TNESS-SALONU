import React from 'react';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExpiryReminderInfo } from '../../utils/membershipHelpers';

interface MembershipReminderBannerProps {
  reminder: ExpiryReminderInfo;
  onRenewClick: () => void;
  onDismiss?: () => void;
}

export default function MembershipReminderBanner({
  reminder,
  onRenewClick,
  onDismiss,
}: MembershipReminderBannerProps) {
  const { t } = useTranslation();
  const isExpired = reminder.type === 'expired';

  return (
    <div
      role="alert"
      className={`border-b ${
        isExpired
          ? 'bg-red-500/10 border-red-500/30 text-red-200'
          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm">
          <AlertTriangle
            className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${
              isExpired ? 'text-red-400' : 'text-amber-400'
            }`}
          />
          <div>
            <span className="font-semibold">{reminder.title}: </span>
            <span className="text-[#e2e8f0]/90">{reminder.message}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <button
            type="button"
            onClick={onRenewClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('membership.renewMembershipBtn')}</span>
          </button>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t('membership.dismissReminderAria')}
              className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
