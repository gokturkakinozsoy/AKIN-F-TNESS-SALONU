import React from 'react';
import { Check, CreditCard, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { User } from 'firebase/auth';
import type {
  MembershipPackageDoc,
  MembershipStatus,
  OnlinePaymentProvider,
  PaymentMethod,
  UserMembershipDoc,
} from '../../types/fitness';
import type { PaymentGatewayCapabilities } from '../../services/paymentPosService';
import {
  computeRenewalPeriod,
  formatCurrencyTry,
  formatTurkishDate,
} from '../../utils/membershipHelpers';
import { LoadingSkeleton } from '../common/StateFeedback';

const PAYMENT_METHODS: { value: PaymentMethod; labelEn: string }[] = [
  { value: 'Kredi / Banka Kartı', labelEn: 'Credit / Debit Card' },
  { value: 'Havale / EFT', labelEn: 'Bank Transfer / EFT' },
  { value: 'Salon Veznesi', labelEn: 'Front Desk' },
];

interface MembershipPackagesGridCardProps {
  currentUser: User | null;
  packages: MembershipPackageDoc[];
  packagesLoading: boolean;
  membership: UserMembershipDoc | null;
  effectiveStatus: MembershipStatus | 'yok';
  todayStr: string;
  monthlyBasePrice: number;
  selectedPaymentMethod: PaymentMethod;
  setSelectedPaymentMethod: (method: PaymentMethod) => void;
  selectedPosProvider?: OnlinePaymentProvider;
  setSelectedPosProvider?: (provider: OnlinePaymentProvider) => void;
  posCapabilities?: PaymentGatewayCapabilities | null;
  busyAction: boolean;
  onSelectPackage: (pkg: MembershipPackageDoc) => Promise<void>;
}

export default function MembershipPackagesGridCard({
  currentUser,
  packages,
  packagesLoading,
  membership,
  effectiveStatus,
  todayStr,
  monthlyBasePrice,
  selectedPaymentMethod,
  setSelectedPaymentMethod,
  selectedPosProvider = 'iyzico',
  setSelectedPosProvider,
  posCapabilities,
  busyAction,
  onSelectPackage,
}: MembershipPackagesGridCardProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');

  return (
    <div id="uyelik-paketleri" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#00ff66] mb-1">
            {t('membership.packagesEyebrow')}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#e2e8f0]">
            {t('membership.packagesTitle')}
          </h2>
          <p className="text-sm text-[#94a3b8] mt-1">
            {membership && effectiveStatus === 'aktif'
              ? t('membership.packagesSubtitleActive')
              : t('membership.packagesSubtitleDefault')}
          </p>
        </div>

        <div className="flex flex-col items-stretch md:items-end gap-2 max-w-full">
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-1.5 overflow-x-auto max-w-full">
            <span className="text-[11px] font-medium text-[#94a3b8] px-2 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              <CreditCard className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('membership.paymentPrefix')}</span>
            </span>
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method.value}
                type="button"
                onClick={() => setSelectedPaymentMethod(method.value)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedPaymentMethod === method.value
                    ? 'bg-[#00ff66] text-[#121416] font-semibold'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {isEn ? method.labelEn : method.value}
              </button>
            ))}
          </div>

          {selectedPaymentMethod === 'Kredi / Banka Kartı' && setSelectedPosProvider && (
            <div className="flex flex-wrap items-center gap-2 bg-[#1a1d20] border border-white/[0.08] rounded-xl px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#94a3b8] whitespace-nowrap">
                <Lock className="w-3.5 h-3.5 text-[#00ff66]" />
                <span>{t('membership.posProviderLabel')}</span>
              </span>
              {(
                [
                  {
                    id: 'iyzico' as OnlinePaymentProvider,
                    label: 'iyzico',
                    ready: Boolean(posCapabilities?.iyzicoConfigured),
                  },
                  {
                    id: 'stripe' as OnlinePaymentProvider,
                    label: 'Stripe',
                    ready: Boolean(posCapabilities?.stripeConfigured),
                  },
                ]
              ).map((gw) => (
                <button
                  key={gw.id}
                  type="button"
                  onClick={() => setSelectedPosProvider(gw.id)}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    selectedPosProvider === gw.id
                      ? 'bg-white/10 text-[#e2e8f0] border border-[#00ff66]/50'
                      : 'text-[#94a3b8] border border-transparent hover:text-[#e2e8f0]'
                  }`}
                >
                  <span>{gw.label}</span>
                  <span aria-hidden="true" className="text-[#64748b]">·</span>
                  <span className={gw.ready ? 'text-[#00ff66]' : 'text-amber-300'}>
                    {gw.ready ? t('membership.posReady') : t('membership.posNeedsKey')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {packagesLoading ? (
        <LoadingSkeleton
          variant="stats"
          count={4}
          label={t('membership.loadingPackages')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {packages.map((pkg) => {
            const perMonth = Math.round(pkg.priceTry / pkg.durationMonths);
            const savingsPct =
              pkg.durationMonths > 1 && monthlyBasePrice > 0
                ? Math.max(
                    0,
                    Math.round((1 - perMonth / monthlyBasePrice) * 100)
                  )
                : 0;
            const previewPeriod = computeRenewalPeriod(
              membership,
              pkg.durationMonths,
              todayStr
            );
            const isRecommended = pkg.packageId === 'quarterly';

            return (
              <div
                key={pkg.packageId}
                className={`bg-[#1a1d20] rounded-xl p-6 flex flex-col justify-between border transition-colors ${
                  isRecommended
                    ? 'border-[#00ff66]/50 shadow-[0_0_30px_-15px_rgba(0,255,102,0.35)]'
                    : 'border-white/[0.08] hover:border-white/20'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#121416] text-[#e2e8f0] border border-white/[0.08]">
                      {t('membership.monthCount', { count: pkg.durationMonths })}
                    </span>
                    {savingsPct > 0 ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/30">
                        {t('membership.savingsPct', { pct: savingsPct })}
                      </span>
                    ) : isRecommended ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#00ff66]/15 text-[#00ff66]">
                        {t('membership.popular')}
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
                      {pkg.name}
                    </h3>
                    <p className="text-xs text-[#94a3b8] mt-1 leading-relaxed min-h-[36px]">
                      {pkg.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-white/[0.06]">
                    <p className="font-display text-3xl font-bold text-[#e2e8f0] tabular-nums">
                      {formatCurrencyTry(pkg.priceTry)}
                    </p>
                    <p className="text-xs text-[#94a3b8] tabular-nums mt-0.5">
                      {t('membership.avgMonthly', {
                        price: formatCurrencyTry(perMonth),
                      })}
                    </p>
                  </div>

                  <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-3 text-[11px] text-[#94a3b8] space-y-1">
                    <div className="flex items-center justify-between">
                      <span>{t('membership.startShort')}</span>
                      <span className="text-[#e2e8f0] font-medium tabular-nums">
                        {formatTurkishDate(previewPeriod.startDate)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>{t('membership.newEndShort')}</span>
                      <span className="text-[#00ff66] font-semibold tabular-nums">
                        {formatTurkishDate(previewPeriod.endDate)}
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-2 pt-1">
                    {pkg.features.map((feat, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-[#e2e8f0]/85"
                      >
                        <Check className="w-3.5 h-3.5 text-[#00ff66] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void onSelectPackage(pkg)}
                  className={`mt-6 w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    isRecommended
                      ? 'bg-[#00ff66] text-[#121416] hover:bg-[#10b981]'
                      : 'bg-[#121416] text-[#00ff66] border border-[#00ff66]/40 hover:bg-[#00ff66] hover:text-[#121416]'
                  }`}
                >
                  {!currentUser
                    ? t('membership.loginToSelectPkg')
                    : membership
                    ? t('membership.renewWithPkg')
                    : t('membership.startMembership')}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
