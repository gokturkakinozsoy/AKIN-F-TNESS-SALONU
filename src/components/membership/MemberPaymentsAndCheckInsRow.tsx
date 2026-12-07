import React from 'react';
import { CreditCard, Download, FileText, QrCode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  GymCheckInDoc,
  MembershipPaymentDoc,
} from '../../types/fitness';
import {
  type AttendanceStats,
  type DuesSummary,
  formatCurrencyTry,
  formatTurkishDate,
  getEffectivePaymentStatus,
} from '../../utils/membershipHelpers';
import { downloadPaymentReceiptPdf } from '../../utils/paymentReceiptPdf';
import {
  EmptyStateCard,
  LoadingSkeleton,
} from '../common/StateFeedback';

interface MemberPaymentsAndCheckInsRowProps {
  todayStr: string;
  payments: MembershipPaymentDoc[];
  paymentsLoading: boolean;
  duesSummary?: DuesSummary;
  checkIns: GymCheckInDoc[];
  checkInsLoading: boolean;
  attendanceStats: AttendanceStats;
  busyAction: boolean;
  onExportPaymentsCsv: () => void;
  onPayPendingAidat?: (paymentId: string) => Promise<void>;
  onOpenReceipt?: (payment: MembershipPaymentDoc) => void;
}

export default function MemberPaymentsAndCheckInsRow({
  todayStr,
  payments,
  paymentsLoading,
  duesSummary,
  checkIns,
  checkInsLoading,
  attendanceStats,
  busyAction,
  onExportPaymentsCsv,
  onPayPendingAidat,
  onOpenReceipt,
}: MemberPaymentsAndCheckInsRowProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
              {t('membership.paymentHistoryTitle')}
            </h3>
            <p className="text-xs text-[#94a3b8]">
              {t('membership.paymentHistorySubtitle')}
            </p>
          </div>
          {payments.length > 0 && (
            <button
              type="button"
              onClick={onExportPaymentsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.1] hover:border-[#00ff66] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('membership.downloadCsv')}</span>
            </button>
          )}
        </div>

        {duesSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-3">
              <p className="text-[11px] text-[#94a3b8]">{t('membership.paidDues')}</p>
              <p className="font-display text-base font-bold text-[#00ff66] tabular-nums mt-0.5">
                {formatCurrencyTry(duesSummary.paidTotalTry)}
              </p>
            </div>
            <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-3">
              <p className="text-[11px] text-[#94a3b8]">{t('membership.pendingDues')}</p>
              <p className="font-display text-base font-bold text-amber-300 tabular-nums mt-0.5">
                {formatCurrencyTry(duesSummary.pendingTotalTry)}
              </p>
            </div>
            <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-3">
              <p className="text-[11px] text-[#94a3b8]">{t('membership.overdueDues')}</p>
              <p className="font-display text-base font-bold text-red-400 tabular-nums mt-0.5">
                {formatCurrencyTry(duesSummary.overdueTotalTry)}
              </p>
            </div>
            <div className="bg-[#121416] border border-white/[0.06] rounded-lg p-3">
              <p className="text-[11px] text-[#94a3b8]">{t('membership.nextDue')}</p>
              <p className="text-xs font-semibold text-[#e2e8f0] tabular-nums mt-1">
                {duesSummary.nextDueDate
                  ? formatTurkishDate(duesSummary.nextDueDate)
                  : t('membership.noDebt')}
              </p>
            </div>
          </div>
        )}

        {paymentsLoading ? (
          <LoadingSkeleton
            variant="rows"
            count={3}
            label={t('membership.loadingPayments')}
          />
        ) : payments.length === 0 ? (
          <EmptyStateCard
            compact
            icon={CreditCard}
            title={t('membership.emptyPaymentsTitle')}
            description={t('membership.emptyPaymentsDesc')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[#94a3b8] border-b border-white/[0.07]">
                  <th className="py-2.5 pr-3 font-medium">
                    {t('membership.colTransaction')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('membership.colPeriod')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('membership.colStatus')}
                  </th>
                  <th className="py-2.5 text-right font-medium">
                    {t('membership.colAmount')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {payments.map((pay) => {
                  const effPayStatus = getEffectivePaymentStatus(pay, todayStr);
                  const isUnpaid =
                    effPayStatus === 'beklemede' || effPayStatus === 'gecikmiş';
                  return (
                    <tr key={pay.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#e2e8f0]">
                          {pay.packageName}
                        </p>
                        <p className="text-[11px] text-[#94a3b8]">
                          {pay.transactionType} · {pay.paymentMethod}
                          {pay.paymentProvider && pay.paymentProvider !== 'manual'
                            ? ` (${pay.paymentProvider === 'iyzico' ? 'iyzico' : 'Stripe'})`
                            : ''}
                          {pay.cardLast4 ? ` · •••• ${pay.cardLast4}` : ''}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-[#94a3b8] tabular-nums whitespace-nowrap">
                        <p>
                          {formatTurkishDate(pay.periodStart)} —{' '}
                          {formatTurkishDate(pay.periodEnd)}
                        </p>
                        {pay.dueDate && isUnpaid && (
                          <p className="text-[11px] text-amber-300">
                            {t('membership.dueDateLabel', {
                              date: formatTurkishDate(pay.dueDate),
                            })}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            effPayStatus === 'ödendi'
                              ? 'bg-[#00ff66]/15 text-[#00ff66]'
                              : effPayStatus === 'gecikmiş'
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {effPayStatus}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1.5">
                          <span className="font-semibold text-[#00ff66] tabular-nums">
                            {formatCurrencyTry(pay.amountTry)}
                          </span>
                          {isUnpaid && onPayPendingAidat && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void onPayPendingAidat(pay.id)}
                              className="px-2.5 py-1 rounded bg-[#00ff66] text-[#121416] text-[11px] font-bold hover:bg-[#10b981] cursor-pointer disabled:opacity-50"
                            >
                              {t('membership.payDuesBtn')}
                            </button>
                          )}
                          {effPayStatus === 'ödendi' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onOpenReceipt) {
                                  onOpenReceipt(pay);
                                } else {
                                  void downloadPaymentReceiptPdf(pay, locale);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#121416] border border-white/[0.12] text-[11px] font-medium text-[#e2e8f0] hover:border-[#00ff66] transition-colors cursor-pointer"
                            >
                              <FileText className="w-3 h-3 text-[#00ff66]" />
                              <span>{t('receipt.rowBtn')}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#00ff66]" />
              <span>{t('membership.recentCheckInsTitle')}</span>
            </h3>
            <p className="text-xs text-[#94a3b8]">
              {t('membership.recentCheckInsSubtitle', {
                count: attendanceStats.last30DaysCount,
              })}
            </p>
          </div>
        </div>

        {checkInsLoading ? (
          <LoadingSkeleton
            variant="rows"
            count={3}
            label={t('membership.loadingCheckIns')}
          />
        ) : checkIns.length === 0 ? (
          <EmptyStateCard
            compact
            icon={QrCode}
            title={t('membership.emptyCheckInsTitle')}
            description={t('membership.emptyCheckInsDesc')}
          />
        ) : (
          <ul className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {checkIns.slice(0, 20).map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 bg-[#121416] border border-white/[0.06] rounded-lg px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#e2e8f0] tabular-nums">
                    {formatTurkishDate(item.checkInDate)} ·{' '}
                    <span className="text-[#00ff66]">{item.checkInTime}</span>
                    {item.checkOutTime && (
                      <span className="text-amber-300">
                        {' '}
                        → {item.checkOutTime}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#94a3b8]">
                    {item.entryMethod}
                    {item.relatedClassTitle
                      ? ` · ${item.relatedClassTitle}`
                      : ''}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                    item.membershipStatus === 'aktif'
                      ? 'bg-[#00ff66]/15 text-[#00ff66]'
                      : 'bg-white/[0.06] text-[#94a3b8]'
                  }`}
                >
                  {item.membershipStatus}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
