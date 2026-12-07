import React, { useMemo, useState } from 'react';
import { Download, FileCheck2, Printer, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MembershipPaymentDoc } from '../../types/fitness';
import {
  buildPaymentReceiptData,
  downloadPaymentReceiptPdf,
} from '../../utils/paymentReceiptPdf';
import { formatCurrencyTry, formatTurkishDate } from '../../utils/membershipHelpers';
import { notifyToast } from '../../utils/toast';

interface PaymentReceiptModalProps {
  payment: MembershipPaymentDoc | null;
  onClose: () => void;
}

export default function PaymentReceiptModal({
  payment,
  onClose,
}: PaymentReceiptModalProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  const dateLocale = locale === 'en' ? 'en-US' : 'tr-TR';
  const [downloading, setDownloading] = useState(false);

  const receipt = useMemo(
    () => (payment ? buildPaymentReceiptData(payment, locale) : null),
    [payment, locale]
  );

  if (!payment || !receipt) return null;

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadPaymentReceiptPdf(payment, locale);
      notifyToast.success(
        t('receipt.downloadedToast', { number: receipt.receiptNumber })
      );
    } catch {
      notifyToast.error(t('receipt.downloadErrorToast'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-receipt-modal-title"
    >
      <div className="w-full max-w-xl bg-[#1a1d20] border border-white/[0.12] rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-[#121416] border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileCheck2 className="w-5 h-5 text-[#00ff66] shrink-0" />
            <div className="min-w-0">
              <h2
                id="payment-receipt-modal-title"
                className="font-display text-lg font-bold text-[#e2e8f0] truncate"
              >
                {t('receipt.modalTitle')}
              </h2>
              <p className="text-xs text-[#94a3b8] font-mono tabular-nums">
                {receipt.receiptNumber} · {receipt.statusLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-2 rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm">
          <dl className="divide-y divide-white/[0.07] text-xs sm:text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[#94a3b8]">{t('receipt.memberName')}</dt>
              <dd className="font-semibold text-[#e2e8f0] text-right">
                {receipt.memberName}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[#94a3b8]">{t('receipt.issueDate')}</dt>
              <dd className="text-[#e2e8f0] tabular-nums text-right">
                {formatTurkishDate(receipt.issuedDate, dateLocale)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[#94a3b8]">{t('receipt.item')}</dt>
              <dd className="font-medium text-[#e2e8f0] text-right">
                {receipt.packageName} ({receipt.transactionType})
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[#94a3b8]">{t('receipt.period')}</dt>
              <dd className="text-[#cbd5e1] tabular-nums text-right">
                {formatTurkishDate(receipt.periodStart, dateLocale)} —{' '}
                {formatTurkishDate(receipt.periodEnd, dateLocale)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[#94a3b8]">{t('receipt.channel')}</dt>
              <dd className="text-[#e2e8f0] text-right">
                {receipt.providerLabel}
                {receipt.maskedCard ? ` · ${receipt.maskedCard}` : ''}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[#94a3b8]">{t('receipt.reference')}</dt>
              <dd className="font-mono text-xs text-[#cbd5e1] text-right break-all">
                {receipt.providerTransactionId}
              </dd>
            </div>
          </dl>

          <div className="bg-[#121416] border border-white/[0.08] rounded-lg p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[#94a3b8]">
              <span>{t('receipt.subtotal')}</span>
              <span className="font-mono tabular-nums text-[#cbd5e1]">
                {receipt.netAmountTry.toFixed(2)} ₺
              </span>
            </div>
            <div className="flex items-center justify-between text-[#94a3b8]">
              <span>{t('receipt.vat', { rate: receipt.vatRatePct })}</span>
              <span className="font-mono tabular-nums text-[#cbd5e1]">
                {receipt.vatAmountTry.toFixed(2)} ₺
              </span>
            </div>
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-sm font-bold">
              <span className="text-[#e2e8f0]">{t('receipt.totalPaid')}</span>
              <span className="text-[#00ff66] font-display text-lg tabular-nums">
                {formatCurrencyTry(receipt.grossAmountTry)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-white/[0.12] bg-[#121416] text-xs font-semibold text-[#e2e8f0] hover:border-white/30 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('receipt.printBtn')}</span>
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadPdf()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {downloading ? t('receipt.preparingPdf') : t('receipt.downloadPdfBtn')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
