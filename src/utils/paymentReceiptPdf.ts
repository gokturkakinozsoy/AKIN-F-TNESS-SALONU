import QRCode from 'qrcode';
import type { MembershipPaymentDoc } from '../types/fitness';
import { formatCurrencyTry, formatTurkishDate, getTurkeyDateStr } from './membershipHelpers';

export interface PaymentReceiptData {
  receiptNumber: string;
  paymentId: string;
  issuedDate: string;
  memberName: string;
  packageName: string;
  durationMonths: number;
  transactionType: string;
  paymentMethod: string;
  providerLabel: string;
  providerTransactionId: string;
  maskedCard: string;
  periodStart: string;
  periodEnd: string;
  grossAmountTry: number;
  netAmountTry: number;
  vatRatePct: number;
  vatAmountTry: number;
  statusLabel: string;
  verificationPayload: string;
}

export function buildReceiptNumber(payment: Pick<MembershipPaymentDoc, 'id' | 'receiptNumber' | 'paidDate' | 'periodStart'>): string {
  if (payment.receiptNumber && payment.receiptNumber.trim()) {
    return payment.receiptNumber.trim();
  }
  const dateSource = payment.paidDate || payment.periodStart || getTurkeyDateStr();
  const year = /^\d{4}/.test(dateSource) ? dateSource.slice(0, 4) : String(new Date().getFullYear());
  const cleanId = (payment.id || '000000').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = cleanId.slice(-6).padStart(6, '0');
  return `AF-${year}-${suffix}`;
}

export function buildPaymentReceiptData(
  payment: MembershipPaymentDoc,
  locale: 'tr' | 'en' = 'tr'
): PaymentReceiptData {
  const receiptNumber = buildReceiptNumber(payment);
  const issuedDate = payment.paidDate || payment.periodStart || getTurkeyDateStr();
  const grossAmountTry = Math.max(0, Number(payment.amountTry) || 0);
  const vatRatePct = 20;
  const netAmountTry = Number((grossAmountTry / (1 + vatRatePct / 100)).toFixed(2));
  const vatAmountTry = Number((grossAmountTry - netAmountTry).toFixed(2));

  let providerLabel: string = payment.paymentMethod;
  if (payment.paymentProvider === 'stripe') {
    providerLabel = locale === 'en' ? 'Stripe Virtual POS' : 'Stripe Sanal POS';
  } else if (payment.paymentProvider === 'iyzico') {
    providerLabel = locale === 'en' ? 'iyzico Virtual POS' : 'iyzico Sanal POS';
  }

  const maskedCard = payment.cardLast4
    ? `${payment.cardBrand ? `${payment.cardBrand} ` : ''}•••• ${payment.cardLast4}`
    : '';

  const providerTransactionId =
    payment.providerTransactionId?.trim() || payment.id;

  const statusLabel =
    payment.status === 'ödendi'
      ? locale === 'en'
        ? 'PAID'
        : 'ÖDENDİ'
      : payment.status.toUpperCase();

  return {
    receiptNumber,
    paymentId: payment.id,
    issuedDate,
    memberName: payment.memberName || (locale === 'en' ? 'Member' : 'Üye'),
    packageName: payment.packageName,
    durationMonths: payment.durationMonths,
    transactionType: payment.transactionType,
    paymentMethod: payment.paymentMethod,
    providerLabel,
    providerTransactionId,
    maskedCard,
    periodStart: payment.periodStart,
    periodEnd: payment.periodEnd,
    grossAmountTry,
    netAmountTry,
    vatRatePct,
    vatAmountTry,
    statusLabel,
    verificationPayload: `AKIN-RECEIPT|${receiptNumber}|${payment.id}|${grossAmountTry}TRY|${issuedDate}`,
  };
}

function transliterateTurkishAscii(input: string): string {
  return input
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/₺/g, 'TRY ')
    .replace(/•/g, '*')
    .replace(/—/g, '-')
    .replace(/·/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfLiteralString(input: string): string {
  return transliterateTurkishAscii(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const totalLength = chunks.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

function asciiBytes(str: string): Uint8Array {
  const arr = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i) & 0xff;
  }
  return arr;
}

function assemblePdfDocument(objects: Array<Uint8Array[]>): Uint8Array {
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushChunk = (c: Uint8Array) => {
    chunks.push(c);
    bytePos += c.length;
  };

  pushChunk(asciiBytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));

  objects.forEach((objParts, idx) => {
    offsets.push(bytePos);
    pushChunk(asciiBytes(`${idx + 1} 0 obj\n`));
    for (const part of objParts) {
      pushChunk(part);
    }
    pushChunk(asciiBytes('\nendobj\n'));
  });

  const xrefOffset = bytePos;
  pushChunk(asciiBytes(`xref\n0 ${objects.length + 1}\n`));
  pushChunk(asciiBytes('0000000000 65535 f \n'));
  for (let i = 1; i <= objects.length; i++) {
    const padded = String(offsets[i]).padStart(10, '0');
    pushChunk(asciiBytes(`${padded} 00000 n \n`));
  }

  pushChunk(
    asciiBytes(
      `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    )
  );

  return concatUint8Arrays(chunks);
}

/**
 * Canvas erişilemeyen ortamlarda (ör. headless testler) standart vektörel %PDF-1.4 A4 makbuz üretir.
 */
export function buildVectorFallbackReceiptPdfBytes(
  receipt: PaymentReceiptData
): Uint8Array {
  const lines: Array<{ y: number; size: number; bold?: boolean; text: string }> = [
    { y: 785, size: 18, bold: true, text: 'AKIN FITNESS SALONU' },
    { y: 765, size: 11, text: 'ELEKTRONIK ODEME MAKBUZU / PAYMENT RECEIPT' },
    { y: 730, size: 10, bold: true, text: `Makbuz No: ${receipt.receiptNumber}` },
    { y: 714, size: 10, text: `Duzenlenme Tarihi: ${receipt.issuedDate}` },
    { y: 698, size: 10, text: `Durum: ${receipt.statusLabel}` },
    { y: 668, size: 10, bold: true, text: `Uye: ${receipt.memberName}` },
    { y: 650, size: 10, text: `Islem Turu: ${receipt.transactionType}` },
    { y: 632, size: 10, text: `Paket / Hizmet: ${receipt.packageName} (${receipt.durationMonths} Ay)` },
    { y: 614, size: 10, text: `Hizmet Donemi: ${receipt.periodStart} - ${receipt.periodEnd}` },
    { y: 596, size: 10, text: `Odeme Kanali: ${receipt.providerLabel}` },
    { y: 578, size: 10, text: `Islem Referans No: ${receipt.providerTransactionId}` },
    ...(receipt.maskedCard
      ? [{ y: 560, size: 10, text: `Kart Bilgisi: ${receipt.maskedCard}` }]
      : []),
    { y: 520, size: 10, text: `Matrah (KDV Haric): ${receipt.netAmountTry.toFixed(2)} TRY` },
    { y: 502, size: 10, text: `KDV (%${receipt.vatRatePct}): ${receipt.vatAmountTry.toFixed(2)} TRY` },
    { y: 480, size: 13, bold: true, text: `GENEL TOPLAM: ${receipt.grossAmountTry.toFixed(2)} TRY` },
    { y: 430, size: 9, text: `Dogrulama Kodu: ${receipt.verificationPayload}` },
  ];

  const streamOps = [
    '0.07 0.08 0.09 rg 42 748 511 54 re f',
    '0.00 1.00 0.40 rg 42 745 511 3 re f',
    ...lines.map((line) => {
      const font = line.bold ? '/F2' : '/F1';
      const color = line.y >= 750 ? '1 1 1 rg' : '0.10 0.12 0.15 rg';
      return `${color} BT ${font} ${line.size} Tf 52 ${line.y} Td (${escapePdfLiteralString(
        line.text
      )}) Tj ET`;
    }),
  ].join('\n');

  const streamBytes = asciiBytes(streamOps);

  return assemblePdfDocument([
    [asciiBytes('<< /Type /Catalog /Pages 2 0 R >>')],
    [asciiBytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')],
    [
      asciiBytes(
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>'
      ),
    ],
    [asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')],
    [asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')],
    [
      asciiBytes(`<< /Length ${streamBytes.length} >>\nstream\n`),
      streamBytes,
      asciiBytes('\nendstream'),
    ],
  ]);
}

export function buildJpegEmbeddedA4PdfBytes(
  jpegBytes: Uint8Array,
  widthPx: number,
  heightPx: number
): Uint8Array {
  const contentOps = 'q\n595 0 0 842 0 0 cm\n/Im1 Do\nQ\n';
  const contentBytes = asciiBytes(contentOps);

  return assemblePdfDocument([
    [asciiBytes('<< /Type /Catalog /Pages 2 0 R >>')],
    [asciiBytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')],
    [
      asciiBytes(
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>'
      ),
    ],
    [
      asciiBytes(
        `<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
      ),
      jpegBytes,
      asciiBytes('\nendstream'),
    ],
    [
      asciiBytes(`<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      asciiBytes('\nendstream'),
    ],
  ]);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const base64 = dataUrl.slice(commaIdx + 1);
  const binStr = atob(base64);
  const out = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    out[i] = binStr.charCodeAt(i);
  }
  return out;
}

async function renderReceiptCanvasJpeg(
  receipt: PaymentReceiptData,
  locale: 'tr' | 'en'
): Promise<{ jpegBytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === 'undefined') return null;

  const width = 1240;
  const height = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return null;

  const isEn = locale === 'en';
  const dateLocale = isEn ? 'en-US' : 'tr-TR';

  // Temiz A4 beyaz kağıt yüzeyi
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Üst koyu kurumsal başlık bandı
  ctx.fillStyle = '#121416';
  ctx.fillRect(0, 0, width, 240);
  ctx.fillStyle = '#00ff66';
  ctx.fillRect(0, 240, width, 8);

  ctx.fillStyle = '#00ff66';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(isEn ? 'PAYMENT RECEIPT' : 'ELEKTRONİK ÖDEME MAKBUZU', 84, 78);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('AKIN FİTNESS SALONU', 84, 138);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '22px sans-serif';
  ctx.fillText(
    isEn
      ? 'Membership, Dues & Virtual POS Transaction Confirmation'
      : 'Üyelik, Aidat & Sanal POS Tahsilat Belgesi',
    84,
    182
  );

  // Sağ üst makbuz numarası ve durum
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '20px sans-serif';
  ctx.fillText(isEn ? 'Receipt No' : 'Makbuz No', width - 84, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(receipt.receiptNumber, width - 84, 126);
  ctx.fillStyle = '#00ff66';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(receipt.statusLabel, width - 84, 170);
  ctx.textAlign = 'left';

  // Bilgi Kartı Satırları
  let cursorY = 330;
  const rowGap = 76;

  const drawRow = (label: string, value: string, mono = false) => {
    ctx!.fillStyle = '#64748b';
    ctx!.font = '600 22px sans-serif';
    ctx!.fillText(label, 84, cursorY);

    ctx!.fillStyle = '#0f172a';
    ctx!.font = mono ? 'bold 24px monospace' : '600 25px sans-serif';
    ctx!.textAlign = 'right';
    ctx!.fillText(value, width - 84, cursorY);
    ctx!.textAlign = 'left';

    ctx!.strokeStyle = '#e2e8f0';
    ctx!.lineWidth = 2;
    ctx!.beginPath();
    ctx!.moveTo(84, cursorY + 24);
    ctx!.lineTo(width - 84, cursorY + 24);
    ctx!.stroke();
    cursorY += rowGap;
  };

  drawRow(isEn ? 'Member Name' : 'Üye Adı Soyadı', receipt.memberName);
  drawRow(
    isEn ? 'Issue Date' : 'Düzenlenme Tarihi',
    formatTurkishDate(receipt.issuedDate, dateLocale)
  );
  drawRow(isEn ? 'Transaction Type' : 'İşlem Türü', receipt.transactionType);
  drawRow(
    isEn ? 'Package / Service' : 'Paket / Hizmet',
    `${receipt.packageName} (${receipt.durationMonths} ${isEn ? 'mo' : 'Ay'})`
  );
  drawRow(
    isEn ? 'Service Period' : 'Hizmet Dönemi',
    `${formatTurkishDate(receipt.periodStart, dateLocale)} — ${formatTurkishDate(
      receipt.periodEnd,
      dateLocale
    )}`
  );
  drawRow(isEn ? 'Payment Channel' : 'Ödeme Kanalı', receipt.providerLabel);
  drawRow(
    isEn ? 'Reference / Transaction ID' : 'Referans / İşlem No',
    receipt.providerTransactionId,
    true
  );
  if (receipt.maskedCard) {
    drawRow(isEn ? 'Card' : 'Kart Bilgisi', receipt.maskedCard, true);
  }

  // Tutar Özeti Kutusu
  cursorY += 36;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(84, cursorY, width - 168, 250);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(84, cursorY, width - 168, 250);

  const summaryRightX = width - 120;
  const summaryLeftX = 120;

  ctx.fillStyle = '#475569';
  ctx.font = '600 23px sans-serif';
  ctx.fillText(
    isEn ? 'Subtotal (Excl. VAT)' : 'Ara Toplam (KDV Hariç)',
    summaryLeftX,
    cursorY + 58
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 24px monospace';
  ctx.fillText(`${receipt.netAmountTry.toFixed(2)} TL`, summaryRightX, cursorY + 58);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '600 23px sans-serif';
  ctx.fillText(
    `${isEn ? 'VAT' : 'KDV'} (%${receipt.vatRatePct})`,
    summaryLeftX,
    cursorY + 108
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 24px monospace';
  ctx.fillText(`${receipt.vatAmountTry.toFixed(2)} TL`, summaryRightX, cursorY + 108);

  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(summaryLeftX, cursorY + 138);
  ctx.lineTo(summaryRightX, cursorY + 138);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(
    isEn ? 'TOTAL PAID (VAT INCL.)' : 'GENEL TOPLAM (KDV DAHİL)',
    summaryLeftX,
    cursorY + 198
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(formatCurrencyTry(receipt.grossAmountTry), summaryRightX, cursorY + 200);
  ctx.textAlign = 'left';

  // Alt doğrulama QR ve açıklama
  const footerY = height - 290;
  try {
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, receipt.verificationPayload, {
      width: 170,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
    ctx.drawImage(qrCanvas, 84, footerY);
  } catch {
    // QR çizimi opsiyoneldir
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    isEn ? 'Electronic Verification' : 'Elektronik Makbuz Doğrulaması',
    285,
    footerY + 42
  );
  ctx.fillStyle = '#64748b';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    isEn
      ? 'This document serves as an official digital payment receipt for Akın Fitness Gym.'
      : 'Bu belge Akın Fitness Salonu üyelik ve aidat tahsilatı için düzenlenmiş dijital makbuzdur.',
    285,
    footerY + 82
  );
  ctx.font = '18px monospace';
  ctx.fillText(receipt.verificationPayload, 285, footerY + 122);

  try {
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.93);
    const jpegBytes = dataUrlToUint8Array(jpegUrl);
    if (!jpegBytes || jpegBytes.length < 100) return null;
    return { jpegBytes, width, height };
  } catch {
    return null;
  }
}

export async function generatePaymentReceiptPdfBytes(
  payment: MembershipPaymentDoc,
  locale: 'tr' | 'en' = 'tr'
): Promise<{
  bytes: Uint8Array;
  filename: string;
  receipt: PaymentReceiptData;
}> {
  const receipt = buildPaymentReceiptData(payment, locale);
  const rendered = await renderReceiptCanvasJpeg(receipt, locale);
  const bytes = rendered
    ? buildJpegEmbeddedA4PdfBytes(rendered.jpegBytes, rendered.width, rendered.height)
    : buildVectorFallbackReceiptPdfBytes(receipt);

  const safeNum = receipt.receiptNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  return {
    bytes,
    filename: `akin-fitness-makbuz-${safeNum}.pdf`,
    receipt,
  };
}

export async function downloadPaymentReceiptPdf(
  payment: MembershipPaymentDoc,
  locale: 'tr' | 'en' = 'tr'
): Promise<PaymentReceiptData> {
  const { bytes, filename, receipt } = await generatePaymentReceiptPdfBytes(payment, locale);
  const arrayBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(arrayBuffer).set(bytes);
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return receipt;
}
