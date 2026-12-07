import crypto from 'crypto';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../../src/i18n';
import type {
  MembershipPackageDoc,
  MembershipPaymentDoc,
} from '../../src/types/fitness';
import {
  buildIyzicoAuthHeader,
  generateServerReceiptNumber,
  resolveSafeIyzicoBaseUrl,
  verifyStripeWebhookSignature,
} from '../../api/_lib/paymentGateways';
import {
  buildPaymentReceiptData,
  buildVectorFallbackReceiptPdfBytes,
  downloadPaymentReceiptPdf,
  generatePaymentReceiptPdfBytes,
} from '../../src/utils/paymentReceiptPdf';
import PaymentReceiptModal from '../../src/components/membership/PaymentReceiptModal';
import MemberPaymentsAndCheckInsRow from '../../src/components/membership/MemberPaymentsAndCheckInsRow';
import MembershipPackagesGridCard from '../../src/components/membership/MembershipPackagesGridCard';

const samplePackages: MembershipPackageDoc[] = [
  {
    packageId: 'monthly',
    name: 'Aylık Standart Üyelik',
    durationMonths: 1,
    priceTry: 1500,
    description: 'Esnek aylık üyelik paketi',
    features: ['Sınırsız salon girişi'],
    isActive: true,
  },
  {
    packageId: 'quarterly',
    name: '3 Aylık Gelişim Paketi',
    durationMonths: 3,
    priceTry: 3900,
    description: 'Avantajlı 3 aylık gelişim paketi',
    features: ['Sınırsız salon girişi', 'QR kart erişimi'],
    isActive: true,
  },
];

const samplePaidPayment: MembershipPaymentDoc = {
  id: 'pay_pos_9988',
  userId: 'user_abc',
  memberName: 'Çağrı Şahin',
  packageId: 'quarterly',
  packageName: '3 Aylık Gelişim Paketi',
  durationMonths: 3,
  amountTry: 3900,
  paymentMethod: 'Kredi / Banka Kartı',
  transactionType: 'Yeni Üyelik',
  periodStart: '2026-12-03',
  periodEnd: '2027-03-03',
  status: 'ödendi',
  paidDate: '2026-12-03',
  paymentProvider: 'stripe',
  providerTransactionId: 'pi_3QTestTx123456',
  receiptNumber: 'AF-2026-9988AABB',
  cardLast4: '4242',
  cardBrand: 'VISA',
};

describe('Sanal POS Altyapısı ve A4 PDF Makbuz Sistemi', () => {
  const originalIyzicoUrl = process.env.IYZICO_BASE_URL;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    if (originalIyzicoUrl === undefined) {
      delete process.env.IYZICO_BASE_URL;
    } else {
      process.env.IYZICO_BASE_URL = originalIyzicoUrl;
    }
  });

  it('buildIyzicoAuthHeader IYZWSv2 HMAC-SHA256 başlığını doğru formatta üretir', () => {
    const header = buildIyzicoAuthHeader({
      uriPath: '/payment/iyzipos/checkoutform/initialize/auth/ecom',
      bodyString: '{"price":"1500.00"}',
      apiKey: 'sandbox-api-key',
      secretKey: 'sandbox-secret-key',
      randomKey: 'rnd12345',
    });

    expect(header.startsWith('IYZWSv2 ')).toBe(true);
    const decoded = Buffer.from(header.slice('IYZWSv2 '.length), 'base64').toString('utf8');
    expect(decoded).toContain('apiKey:sandbox-api-key');
    expect(decoded).toContain('randomKey:rnd12345');

    const expectedSig = crypto
      .createHmac('sha256', 'sandbox-secret-key')
      .update('rnd12345/payment/iyzipos/checkoutform/initialize/auth/ecom{"price":"1500.00"}', 'utf8')
      .digest('hex');
    expect(decoded).toContain(`signature:${expectedSig}`);
  });

  it('verifyStripeWebhookSignature geçerli imzayı kabul eder, sahte veya süresi dolmuş imzayı reddeder', () => {
    const webhookSecret = 'whsec_test_secret_123456';
    const rawBody = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
    const nowSec = Math.floor(Date.now() / 1000);
    const validSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${nowSec}.${rawBody}`, 'utf8')
      .digest('hex');

    expect(
      verifyStripeWebhookSignature({
        rawBody,
        signatureHeader: `t=${nowSec},v1=${validSig}`,
        webhookSecret,
      })
    ).toBe(true);

    // Manipüle edilmiş gövde
    expect(
      verifyStripeWebhookSignature({
        rawBody: `${rawBody} `,
        signatureHeader: `t=${nowSec},v1=${validSig}`,
        webhookSecret,
      })
    ).toBe(false);

    // Süresi dolmuş (10 dk eski) zaman damgası
    const staleSec = nowSec - 600;
    const staleSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${staleSec}.${rawBody}`, 'utf8')
      .digest('hex');
    expect(
      verifyStripeWebhookSignature({
        rawBody,
        signatureHeader: `t=${staleSec},v1=${staleSig}`,
        webhookSecret,
      })
    ).toBe(false);
  });

  it('resolveSafeIyzicoBaseUrl yalnızca izin verilen resmi iyzico HTTPS uçlarını kabul eder', () => {
    process.env.IYZICO_BASE_URL = 'https://evil-attacker.example.com';
    expect(resolveSafeIyzicoBaseUrl()).toEqual({
      url: 'https://sandbox-api.iyzipay.com',
      mode: 'sandbox',
    });

    process.env.IYZICO_BASE_URL = 'http://api.iyzipay.com';
    expect(resolveSafeIyzicoBaseUrl()).toEqual({
      url: 'https://sandbox-api.iyzipay.com',
      mode: 'sandbox',
    });

    process.env.IYZICO_BASE_URL = 'https://api.iyzipay.com';
    expect(resolveSafeIyzicoBaseUrl()).toEqual({
      url: 'https://api.iyzipay.com',
      mode: 'live',
    });

    expect(generateServerReceiptNumber('pi_test_123')).toMatch(/^AF-\d{4}-[0-9A-F]{8}$/);
  });

  it('buildPaymentReceiptData KDV %20 matrah hesabını yapar ve generatePaymentReceiptPdfBytes geçerli %PDF-1.4 üretir', async () => {
    const receipt = buildPaymentReceiptData(samplePaidPayment, 'tr');
    expect(receipt.receiptNumber).toBe('AF-2026-9988AABB');
    expect(receipt.vatRatePct).toBe(20);
    expect(receipt.netAmountTry).toBe(3250);
    expect(receipt.vatAmountTry).toBe(650);
    expect(receipt.grossAmountTry).toBe(3900);
    expect(receipt.maskedCard).toBe('VISA •••• 4242');

    // Vektörel PDF çıktısı %PDF-1.4, xref ve %%EOF içermeli
    const fallbackBytes = buildVectorFallbackReceiptPdfBytes(receipt);
    const ascii = new TextDecoder('latin1').decode(fallbackBytes);
    expect(ascii.startsWith('%PDF-1.4')).toBe(true);
    expect(ascii).toContain('xref');
    expect(ascii).toContain('%%EOF');
    expect(ascii).toContain('AF-2026-9988AABB');
    expect(ascii).toContain('Cagri Sahin');
    expect(ascii).toContain('GENEL TOPLAM: 3900.00 TRY');

    // Yüksek seviyeli PDF üreticisi ve indirme akışı Blob + anchor tıkla ile çalışır
    const generated = await generatePaymentReceiptPdfBytes(samplePaidPayment, 'tr');
    expect(generated.filename).toBe('akin-fitness-makbuz-AF-2026-9988AABB.pdf');
    expect(new TextDecoder('latin1').decode(generated.bytes.slice(0, 8))).toBe('%PDF-1.4');

    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-receipt-pdf');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    await downloadPaymentReceiptPdf(samplePaidPayment, 'tr');
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('PaymentReceiptModal makbuz kalemlerini, KDV dökümünü gösterir ve PDF indirmeyi tetikler', async () => {
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-receipt-modal');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(<PaymentReceiptModal payment={samplePaidPayment} onClose={vi.fn()} />);

    expect(screen.getByText('Ödeme Makbuzu (PDF)')).toBeInTheDocument();
    expect(screen.getByText('Çağrı Şahin')).toBeInTheDocument();
    expect(screen.getByText('3250.00 ₺')).toBeInTheDocument();
    expect(screen.getByText('650.00 ₺')).toBeInTheDocument();
    expect(screen.getByText(/VISA •••• 4242/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Makbuz PDF İndir' }));
    await waitFor(() => expect(createUrlSpy).toHaveBeenCalledTimes(1));
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('MemberPaymentsAndCheckInsRow ödenen satırlarda Makbuz PDF düğmesi açar ve MembershipPackagesGridCard POS seçicisini yönetir', () => {
    const onOpenReceipt = vi.fn();
    const onSelectProvider = vi.fn();
    const onSelectMethod = vi.fn();

    render(
      <>
        <MembershipPackagesGridCard
          currentUser={null}
          packages={samplePackages}
          packagesLoading={false}
          membership={null}
          effectiveStatus="yok"
          todayStr="2026-12-03"
          monthlyBasePrice={1500}
          selectedPaymentMethod="Kredi / Banka Kartı"
          setSelectedPaymentMethod={onSelectMethod}
          selectedPosProvider="iyzico"
          setSelectedPosProvider={onSelectProvider}
          posCapabilities={{
            stripeConfigured: true,
            iyzicoConfigured: false,
            iyzicoMode: 'sandbox',
            activeProviders: ['stripe'],
          }}
          busyAction={false}
          onSelectPackage={vi.fn()}
        />
        <MemberPaymentsAndCheckInsRow
          todayStr="2026-12-03"
          payments={[samplePaidPayment]}
          paymentsLoading={false}
          checkIns={[]}
          checkInsLoading={false}
          attendanceStats={{
            totalCheckIns: 0,
            thisMonthCheckIns: 0,
            last30DaysCount: 0,
            weeklyFrequency: 0,
            lastCheckIn: null,
          }}
          busyAction={false}
          onExportPaymentsCsv={vi.fn()}
          onOpenReceipt={onOpenReceipt}
        />
      </>
    );

    expect(screen.getByText('Sanal POS Altyapısı:')).toBeInTheDocument();
    const stripeBtn = screen.getByRole('button', { name: /Stripe/i });
    fireEvent.click(stripeBtn);
    expect(onSelectProvider).toHaveBeenCalledWith('stripe');

    fireEvent.click(screen.getByRole('button', { name: 'Makbuz PDF' }));
    expect(onOpenReceipt).toHaveBeenCalledWith(samplePaidPayment);
  });
});
