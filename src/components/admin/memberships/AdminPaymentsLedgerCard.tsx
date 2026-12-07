import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CreditCard, Download, FileText } from 'lucide-react';
import type { MembershipPaymentDoc } from '../../../types/fitness';
import {
  formatCurrencyTry,
  formatTurkishDate,
  getEffectivePaymentStatus,
} from '../../../utils/membershipHelpers';
import PaymentReceiptModal from '../../membership/PaymentReceiptModal';

interface AdminPaymentsLedgerCardProps {
  payments: MembershipPaymentDoc[];
  todayDateStr: string;
  onExportPaymentsCsv: () => void;
}

export default function AdminPaymentsLedgerCard({
  payments,
  todayDateStr,
  onExportPaymentsCsv,
}: AdminPaymentsLedgerCardProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';
  const [selectedReceiptPayment, setSelectedReceiptPayment] =
    useState<MembershipPaymentDoc | null>(null);

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-[#00ff66]" />
          <div>
            <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
              {t('admin.memberships.paymentsTitle')}
            </h3>
            <p className="text-xs text-[#94a3b8]">
              {t('admin.memberships.paymentsSubtitle', {
                count: payments.length,
              })}
            </p>
          </div>
        </div>
        {payments.length > 0 && (
          <button
            type="button"
            onClick={onExportPaymentsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.1] hover:border-[#00ff66] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('admin.memberships.csvDownload')}</span>
          </button>
        )}
      </div>

      {payments.length === 0 ? (
        <p className="text-xs text-[#94a3b8] py-6 text-center">
          {t('admin.memberships.emptyPayments')}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[#94a3b8] border-b border-white/[0.07]">
                <th className="py-2.5 pr-3 font-medium">
                  {t('admin.memberships.colMember')}
                </th>
                <th className="py-2.5 pr-3 font-medium">
                  {t('admin.memberships.colPackageTx')}
                </th>
                <th className="py-2.5 pr-3 font-medium">
                  {t('admin.memberships.colPeriod')}
                </th>
                <th className="py-2.5 pr-3 font-medium">
                  {t('admin.memberships.colStatus')}
                </th>
                <th className="py-2.5 pr-3 font-medium">
                  {t('admin.memberships.colMethod')}
                </th>
                <th className="py-2.5 pr-3 text-right font-medium">
                  {t('admin.memberships.colAmount')}
                </th>
                <th className="py-2.5 text-right font-medium">
                  {t('receipt.colHeader')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {payments.slice(0, 50).map((pay) => {
                const effPay = getEffectivePaymentStatus(pay, todayDateStr);
                return (
                  <tr key={pay.docPath || pay.id}>
                    <td className="py-2.5 pr-3 font-medium text-[#e2e8f0]">
                      {pay.memberName}
                    </td>
                    <td className="py-2.5 pr-3 text-[#94a3b8]">
                      <span className="text-[#e2e8f0]">{pay.packageName}</span>{' '}
                      ·{' '}
                      {t(`admin.memberships.txTypes.${pay.transactionType}`, {
                        defaultValue: pay.transactionType,
                      })}
                    </td>
                    <td className="py-2.5 pr-3 text-[#94a3b8] tabular-nums whitespace-nowrap">
                      {formatTurkishDate(pay.periodStart, locale)} —{' '}
                      {formatTurkishDate(pay.periodEnd, locale)}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          effPay === 'ödendi'
                            ? 'bg-[#00ff66]/15 text-[#00ff66]'
                            : effPay === 'gecikmiş'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {t(`admin.memberships.paymentStatuses.${effPay}`, {
                          defaultValue: effPay,
                        })}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[#94a3b8]">
                      {t(
                        `admin.memberships.paymentMethods.${pay.paymentMethod}`,
                        {
                          defaultValue: pay.paymentMethod,
                        }
                      )}
                      {pay.paymentProvider && pay.paymentProvider !== 'manual'
                        ? ` (${pay.paymentProvider === 'iyzico' ? 'iyzico' : 'Stripe'})`
                        : ''}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-semibold text-[#00ff66] tabular-nums whitespace-nowrap">
                      {formatCurrencyTry(pay.amountTry)}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      {effPay === 'ödendi' ? (
                        <button
                          type="button"
                          onClick={() => setSelectedReceiptPayment(pay)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#121416] border border-white/[0.12] text-[11px] font-medium text-[#e2e8f0] hover:border-[#00ff66] cursor-pointer"
                        >
                          <FileText className="w-3 h-3 text-[#00ff66]" />
                          <span>{t('receipt.rowBtn')}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#64748b]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PaymentReceiptModal
        payment={selectedReceiptPayment}
        onClose={() => setSelectedReceiptPayment(null)}
      />
    </div>
  );
}
