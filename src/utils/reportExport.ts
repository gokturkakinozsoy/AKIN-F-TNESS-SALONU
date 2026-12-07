import type { AdminOverviewAnalytics } from './adminAnalytics';
import type { AdminUserOption } from '../hooks/useAdminPanelData';
import type {
  GymCheckInDoc,
  MembershipPaymentDoc,
  UserMembershipDoc,
} from '../types/fitness';
import { formatCurrencyTry, formatTurkishDate } from './membershipHelpers';

function escapeXml(value: unknown): string {
  const str = String(value ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildWorksheetXml(
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number>>
): string {
  const safeSheetName = escapeXml(
    sheetName.replace(/[\\/*?:\[\]]/g, ' ').slice(0, 31)
  );

  const headerCells = headers
    .map(
      (h) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
    )
    .join('');

  const dataRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<Cell><Data ss:Type="Number">${cell}</Data></Cell>`;
          }
          return `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('\n');

  return `<Worksheet ss:Name="${safeSheetName}">
  <Table>
    <Row>${headerCells}</Row>
    ${dataRows}
  </Table>
</Worksheet>`;
}

export interface AdminReportBundle {
  analytics: AdminOverviewAnalytics;
  registeredUsers: AdminUserOption[];
  memberships: UserMembershipDoc[];
  payments: MembershipPaymentDoc[];
  checkIns: GymCheckInDoc[];
  adminName: string;
}

export function exportAdminExcelWorkbook(bundle: AdminReportBundle): void {
  const { analytics, registeredUsers, memberships, payments, checkIns, adminName } =
    bundle;

  const summaryRows: Array<Array<string | number>> = [
    ['Rapor Tarihi', analytics.todayDateStr, 'Oluşturan Yönetici', adminName],
    ['Toplam Kayıtlı Kullanıcı', analytics.memberCounts.totalUsers, 'Rol Dağılımı', `${analytics.memberCounts.regularMembers} Üye / ${analytics.memberCounts.trainers} Antrenör / ${analytics.memberCounts.admins} Yönetici`],
    ['Aktif Üyelik Sayısı', analytics.membershipCounts.active, 'Aktiflik Oranı', `%${analytics.membershipCounts.activeRatePct}`],
    ['Süresi Dolan Üyelik', analytics.membershipCounts.expired, 'Dondurulmuş / Yakında Dolacak', `${analytics.membershipCounts.frozen} dondurulmuş / ${analytics.membershipCounts.expiringSoon} yakında dolacak`],
    ['Bugünkü Salon Ziyareti', analytics.visitStats.todayVisits, 'Bu Ayki Ziyaret', `${analytics.visitStats.monthVisits} (${analytics.visitStats.uniqueMonthlyVisitors} tekil üye)`],
    ['Bu Ayki Gelir (TRY)', analytics.revenueStats.currentMonthRevenueTry, 'Toplam Tahsilat (TRY)', analytics.revenueStats.totalRevenueTry],
    ['Bu Ay Yeni Kayıt', analytics.registrationStats.newThisMonthUsers, 'Son 30 Gün Yeni Kayıt', analytics.registrationStats.newLast30DaysUsers],
  ];

  const monthlyRevenueRows: Array<Array<string | number>> =
    analytics.revenueStats.monthlySeries.map((m) => [
      m.label,
      m.txCount,
      m.newCount,
      m.newRevenueTry,
      m.renewalCount,
      m.renewalRevenueTry,
      m.revenueTry,
    ]);

  const userRows: Array<Array<string | number>> = registeredUsers.map((u) => [
    u.displayName,
    u.rol,
    u.goal || '-',
    u.level || '-',
    u.createdAtSeconds
      ? new Date(u.createdAtSeconds * 1000).toLocaleDateString('tr-TR')
      : '-',
  ]);

  const membershipRows: Array<Array<string | number>> = memberships.map((m) => [
    m.memberName,
    m.packageName,
    m.durationMonths,
    m.priceTry,
    m.startDate,
    m.endDate,
    m.status,
  ]);

  const paymentRows: Array<Array<string | number>> = payments.map((p) => [
    p.memberName,
    p.transactionType,
    p.packageName,
    p.amountTry,
    p.paymentMethod,
    p.periodStart,
    p.periodEnd,
    p.status,
  ]);

  const checkInRows: Array<Array<string | number>> = checkIns.map((c) => [
    c.memberName,
    c.checkInDate,
    c.checkInTime,
    c.entryMethod,
    c.membershipStatus,
  ]);

  const programAndEquipmentRows: Array<Array<string | number>> = [
    ...analytics.topPrograms.slice(0, 15).map((p, idx) => [
      'Antrenman Programı',
      idx + 1,
      p.title,
      p.category,
      p.completedSessions,
      `${p.totalSets} set / ${p.totalMinutes} dk / ${p.communityLikes} beğeni`,
    ]),
    ...analytics.topEquipment.slice(0, 15).map((eq, idx) => [
      'Spor Aleti',
      idx + 1,
      eq.name,
      eq.zone,
      eq.totalScore,
      `${eq.favoriteCount} favori / ${eq.routineMentions + eq.trainerMentions} program`,
    ]),
  ];

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="11"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#121416" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  ${buildWorksheetXml('Genel Özet', ['Metrik', 'Değer', 'Ek Bilgi', 'Detay'], summaryRows)}
  ${buildWorksheetXml('Aylık Gelir', ['Dönem', 'İşlem Sayısı', 'Yeni Üyelik', 'Yeni Gelir (TL)', 'Yenileme', 'Yenileme Geliri (TL)', 'Toplam Gelir (TL)'], monthlyRevenueRows)}
  ${buildWorksheetXml('Üyeler', ['Ad Soyad', 'Rol', 'Hedef', 'Seviye', 'Kayıt Tarihi'], userRows)}
  ${buildWorksheetXml('Üyelikler', ['Üye Adı', 'Paket', 'Süre (Ay)', 'Tutar (TL)', 'Başlangıç', 'Bitiş', 'Durum'], membershipRows)}
  ${buildWorksheetXml('Ödemeler', ['Üye Adı', 'İşlem Türü', 'Paket', 'Tutar (TL)', 'Ödeme Yöntemi', 'Dönem Başlangıç', 'Dönem Bitiş', 'Durum'], paymentRows)}
  ${buildWorksheetXml('QR Girişler', ['Üye Adı', 'Tarih', 'Saat', 'Giriş Yöntemi', 'Üyelik Durumu'], checkInRows)}
  ${buildWorksheetXml('Program ve Ekipman', ['Kategori', 'Sıra', 'Başlık / Ad', 'Alan / Tür', 'Skor / Oturum', 'Detay'], programAndEquipmentRows)}
</Workbook>`;

  const blob = new Blob(['\uFEFF' + workbookXml], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `akin-fitness-yonetici-raporu-${analytics.todayDateStr}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* -------------------------------------------------------------------------- */
/* Multi-page High-DPI Canvas -> Standart PDF 1.4 Oluşturucu                  */
/* -------------------------------------------------------------------------- */

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildPdfFromJpegPages(
  pages: Array<{ jpegBytes: Uint8Array; width: number; height: number }>
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const offsets: number[] = [0];

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };
  const beginObj = (objNum: number) => {
    offsets[objNum] = offset;
    pushStr(`${objNum} 0 obj\n`);
  };
  const endObj = () => {
    pushStr('\nendobj\n');
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Nesne dağılımı:
  // 1 = Catalog, 2 = Pages
  // Her sayfa i için: Page = 3 + i*3, Contents = 4 + i*3, Image XObject = 5 + i*3
  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  beginObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  beginObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
  );
  endObj();

  const a4WidthPt = 595.28;
  const a4HeightPt = 841.89;

  pages.forEach((page, i) => {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imageId = 5 + i * 3;
    const streamStr = `q\n${a4WidthPt.toFixed(2)} 0 0 ${a4HeightPt.toFixed(2)} 0 0 cm\n/Im${i} Do\nQ\n`;
    const streamBytes = encoder.encode(streamStr);

    beginObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${a4WidthPt.toFixed(2)} ${a4HeightPt.toFixed(2)}] /Resources << /XObject << /Im${i} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    endObj();

    beginObj(contentId);
    pushStr(`<< /Length ${streamBytes.length} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('\nendstream');
    endObj();

    beginObj(imageId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream');
    endObj();
  });

  const xrefOffset = offset;
  const totalObjects = 2 + pages.length * 3 + 1;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr('0000000000 65535 f \n');
  for (let objId = 1; objId < totalObjects; objId++) {
    const pos = String(offsets[objId] || 0).padStart(10, '0');
    pushStr(`${pos} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  const merged = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.length;
  }
  return merged;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 3 && ctx.measureText(out + '...').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + '...';
}

export function exportAdminPdfReport(bundle: AdminReportBundle): void {
  const { analytics, memberships, payments, adminName } = bundle;
  const pageWidth = 1240;
  const pageHeight = 1754;

  // Sayfa 1: Genel Yönetici Özeti, Üyelik Durumları ve Aylık Gelir
  const c1 = document.createElement('canvas');
  c1.width = pageWidth;
  c1.height = pageHeight;
  const ctx1 = c1.getContext('2d');
  if (!ctx1) {
    throw new Error('PDF oluşturma bağlamı başlatılamadı.');
  }

  ctx1.fillStyle = '#FFFFFF';
  ctx1.fillRect(0, 0, pageWidth, pageHeight);

  // Üst Başlık Bandı
  ctx1.fillStyle = '#121416';
  ctx1.fillRect(0, 0, pageWidth, 165);
  ctx1.fillStyle = '#00FF66';
  ctx1.fillRect(0, 160, pageWidth, 5);

  ctx1.fillStyle = '#00FF66';
  ctx1.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx1.fillText('AKIN FİTNESS SALONU', 64, 58);

  ctx1.fillStyle = '#FFFFFF';
  ctx1.font = 'bold 34px Inter, system-ui, sans-serif';
  ctx1.fillText('Yönetici Performans ve Finansal Raporu', 64, 108);

  ctx1.fillStyle = '#94A3B8';
  ctx1.font = '18px Inter, system-ui, sans-serif';
  ctx1.fillText(
    `Rapor Tarihi: ${formatTurkishDate(analytics.todayDateStr)}   ·   Hazırlayan: ${adminName}`,
    64,
    140
  );

  // 4 KPI Kartı
  const kpis = [
    {
      label: 'Toplam Üye',
      value: String(analytics.memberCounts.totalUsers),
      sub: `${analytics.memberCounts.regularMembers} üye · ${analytics.memberCounts.trainers} antrenör`,
    },
    {
      label: 'Aktif Üyelik',
      value: `${analytics.membershipCounts.active} (%${analytics.membershipCounts.activeRatePct})`,
      sub: `${analytics.membershipCounts.expired} süresi dolan · ${analytics.membershipCounts.frozen} dondurulmuş`,
    },
    {
      label: 'Salon Ziyareti',
      value: `${analytics.visitStats.todayVisits} / ${analytics.visitStats.monthVisits}`,
      sub: `Bugün / Bu ay (${analytics.visitStats.uniqueMonthlyVisitors} tekil)`,
    },
    {
      label: 'Bu Ayki Gelir',
      value: formatCurrencyTry(analytics.revenueStats.currentMonthRevenueTry),
      sub: `Toplam: ${formatCurrencyTry(analytics.revenueStats.totalRevenueTry)}`,
    },
  ];

  const cardW = 264;
  const cardGap = 18;
  kpis.forEach((k, idx) => {
    const x = 64 + idx * (cardW + cardGap);
    const y = 205;
    drawRoundedRect(ctx1, x, y, cardW, 138, 12);
    ctx1.fillStyle = '#F8FAFC';
    ctx1.fill();
    ctx1.strokeStyle = '#E2E8F0';
    ctx1.lineWidth = 2;
    ctx1.stroke();

    ctx1.fillStyle = '#475569';
    ctx1.font = 'bold 16px Inter, system-ui, sans-serif';
    ctx1.fillText(k.label, x + 18, y + 34);

    ctx1.fillStyle = '#0F172A';
    ctx1.font = 'bold 28px Inter, system-ui, sans-serif';
    ctx1.fillText(truncateCanvasText(ctx1, k.value, cardW - 36), x + 18, y + 80);

    ctx1.fillStyle = '#64748B';
    ctx1.font = '14px Inter, system-ui, sans-serif';
    ctx1.fillText(truncateCanvasText(ctx1, k.sub, cardW - 36), x + 18, y + 114);
  });

  // Bölüm: Son 6 Ay Gelir ve Üyelik Tahsilat Tablosu
  let yCursor = 395;
  ctx1.fillStyle = '#0F172A';
  ctx1.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx1.fillText('Aylık Gelir ve İşlem Özeti (Son 6 Ay)', 64, yCursor);
  yCursor += 20;

  ctx1.fillStyle = '#1E293B';
  ctx1.fillRect(64, yCursor, pageWidth - 128, 44);
  ctx1.fillStyle = '#FFFFFF';
  ctx1.font = 'bold 16px Inter, system-ui, sans-serif';
  ctx1.fillText('Dönem', 84, yCursor + 28);
  ctx1.fillText('İşlem', 330, yCursor + 28);
  ctx1.fillText('Yeni Üyelik', 470, yCursor + 28);
  ctx1.fillText('Yenileme', 710, yCursor + 28);
  ctx1.fillText('Toplam Gelir', 960, yCursor + 28);
  yCursor += 44;

  analytics.revenueStats.monthlySeries.forEach((m, rowIdx) => {
    ctx1.fillStyle = rowIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx1.fillRect(64, yCursor, pageWidth - 128, 44);
    ctx1.strokeStyle = '#E2E8F0';
    ctx1.lineWidth = 1;
    ctx1.strokeRect(64, yCursor, pageWidth - 128, 44);

    ctx1.fillStyle = '#0F172A';
    ctx1.font = '16px Inter, system-ui, sans-serif';
    ctx1.fillText(m.label, 84, yCursor + 28);
    ctx1.fillText(String(m.txCount), 330, yCursor + 28);
    ctx1.fillText(
      `${m.newCount} (${formatCurrencyTry(m.newRevenueTry)})`,
      470,
      yCursor + 28
    );
    ctx1.fillText(
      `${m.renewalCount} (${formatCurrencyTry(m.renewalRevenueTry)})`,
      710,
      yCursor + 28
    );
    ctx1.font = 'bold 16px Inter, system-ui, sans-serif';
    ctx1.fillText(formatCurrencyTry(m.revenueTry), 960, yCursor + 28);
    yCursor += 44;
  });

  // Bölüm: Ödeme Kanalları & Paket Dağılımı
  yCursor += 55;
  ctx1.fillStyle = '#0F172A';
  ctx1.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx1.fillText('Paket Bazlı Gelir ve Aktif Üye Dağılımı', 64, yCursor);
  yCursor += 20;

  ctx1.fillStyle = '#1E293B';
  ctx1.fillRect(64, yCursor, pageWidth - 128, 44);
  ctx1.fillStyle = '#FFFFFF';
  ctx1.font = 'bold 16px Inter, system-ui, sans-serif';
  ctx1.fillText('Paket Adı', 84, yCursor + 28);
  ctx1.fillText('Aktif Üye', 460, yCursor + 28);
  ctx1.fillText('Ödeme Adedi', 670, yCursor + 28);
  ctx1.fillText('Gelir Payı', 860, yCursor + 28);
  ctx1.fillText('Toplam Tutar', 1020, yCursor + 28);
  yCursor += 44;

  analytics.revenueStats.packageBreakdown.forEach((pkg, rowIdx) => {
    ctx1.fillStyle = rowIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx1.fillRect(64, yCursor, pageWidth - 128, 44);
    ctx1.strokeStyle = '#E2E8F0';
    ctx1.strokeRect(64, yCursor, pageWidth - 128, 44);

    ctx1.fillStyle = '#0F172A';
    ctx1.font = '16px Inter, system-ui, sans-serif';
    ctx1.fillText(pkg.packageName, 84, yCursor + 28);
    ctx1.fillText(String(pkg.activeMembers), 460, yCursor + 28);
    ctx1.fillText(String(pkg.paymentCount), 670, yCursor + 28);
    ctx1.fillText(`%${pkg.pct}`, 860, yCursor + 28);
    ctx1.font = 'bold 16px Inter, system-ui, sans-serif';
    ctx1.fillText(formatCurrencyTry(pkg.revenueTry), 1020, yCursor + 28);
    yCursor += 44;
  });

  // Bölüm: Son Ödemeler (Sayfa 1 alt kısmı)
  yCursor += 55;
  ctx1.fillStyle = '#0F172A';
  ctx1.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx1.fillText('Son Ödeme İşlemleri (İlk 8 Kayıt)', 64, yCursor);
  yCursor += 20;

  ctx1.fillStyle = '#1E293B';
  ctx1.fillRect(64, yCursor, pageWidth - 128, 42);
  ctx1.fillStyle = '#FFFFFF';
  ctx1.font = 'bold 15px Inter, system-ui, sans-serif';
  ctx1.fillText('Üye', 84, yCursor + 27);
  ctx1.fillText('Paket / İşlem', 360, yCursor + 27);
  ctx1.fillText('Yöntem', 680, yCursor + 27);
  ctx1.fillText('Dönem', 880, yCursor + 27);
  ctx1.fillText('Tutar', 1070, yCursor + 27);
  yCursor += 42;

  payments.slice(0, 8).forEach((p, idx) => {
    ctx1.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx1.fillRect(64, yCursor, pageWidth - 128, 40);
    ctx1.strokeStyle = '#E2E8F0';
    ctx1.strokeRect(64, yCursor, pageWidth - 128, 40);

    ctx1.fillStyle = '#0F172A';
    ctx1.font = '15px Inter, system-ui, sans-serif';
    ctx1.fillText(truncateCanvasText(ctx1, p.memberName, 250), 84, yCursor + 26);
    ctx1.fillText(
      truncateCanvasText(ctx1, `${p.packageName} (${p.transactionType})`, 300),
      360,
      yCursor + 26
    );
    ctx1.fillText(truncateCanvasText(ctx1, p.paymentMethod, 180), 680, yCursor + 26);
    ctx1.fillText(`${p.periodStart}`, 880, yCursor + 26);
    ctx1.font = 'bold 15px Inter, system-ui, sans-serif';
    ctx1.fillText(formatCurrencyTry(p.amountTry), 1070, yCursor + 26);
    yCursor += 40;
  });

  ctx1.fillStyle = '#64748B';
  ctx1.font = '14px Inter, system-ui, sans-serif';
  ctx1.fillText(
    'Akın Fitness Salonu · Yönetici Raporlama Sistemi · Sayfa 1 / 2',
    64,
    pageHeight - 40
  );

  // Sayfa 2: Popüler Programlar, Ekipman Kullanımı & Aktif Üyelik Özeti
  const c2 = document.createElement('canvas');
  c2.width = pageWidth;
  c2.height = pageHeight;
  const ctx2 = c2.getContext('2d');
  if (!ctx2) {
    throw new Error('PDF 2. sayfa bağlamı başlatılamadı.');
  }

  ctx2.fillStyle = '#FFFFFF';
  ctx2.fillRect(0, 0, pageWidth, pageHeight);

  ctx2.fillStyle = '#121416';
  ctx2.fillRect(0, 0, pageWidth, 105);
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = 'bold 26px Inter, system-ui, sans-serif';
  ctx2.fillText('Program, Ekipman ve Üyelik Detay Analizi', 64, 64);

  let y2 = 160;
  ctx2.fillStyle = '#0F172A';
  ctx2.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx2.fillText('En Çok Kullanılan Antrenman Programları', 64, y2);
  y2 += 20;

  ctx2.fillStyle = '#1E293B';
  ctx2.fillRect(64, y2, pageWidth - 128, 42);
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = 'bold 15px Inter, system-ui, sans-serif';
  ctx2.fillText('Sıra', 84, y2 + 27);
  ctx2.fillText('Program Başlığı', 160, y2 + 27);
  ctx2.fillText('Kategori', 620, y2 + 27);
  ctx2.fillText('Oturum', 800, y2 + 27);
  ctx2.fillText('Beğeni / Atama', 940, y2 + 27);
  y2 += 42;

  const topProgs = analytics.topPrograms.slice(0, 8);
  if (topProgs.length === 0) {
    ctx2.fillStyle = '#F8FAFC';
    ctx2.fillRect(64, y2, pageWidth - 128, 44);
    ctx2.fillStyle = '#64748B';
    ctx2.font = '15px Inter, system-ui, sans-serif';
    ctx2.fillText('Henüz antrenman program kullanım verisi kaydedilmemiş.', 84, y2 + 28);
    y2 += 44;
  } else {
    topProgs.forEach((p, idx) => {
      ctx2.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      ctx2.fillRect(64, y2, pageWidth - 128, 42);
      ctx2.strokeStyle = '#E2E8F0';
      ctx2.strokeRect(64, y2, pageWidth - 128, 42);

      ctx2.fillStyle = '#0F172A';
      ctx2.font = '15px Inter, system-ui, sans-serif';
      ctx2.fillText(`#${idx + 1}`, 84, y2 + 27);
      ctx2.fillText(truncateCanvasText(ctx2, p.title, 440), 160, y2 + 27);
      ctx2.fillText(p.category, 620, y2 + 27);
      ctx2.fillText(String(p.completedSessions), 800, y2 + 27);
      ctx2.fillText(
        `${p.communityLikes} beğeni · ${p.trainerAssignedCount} atama`,
        940,
        y2 + 27
      );
      y2 += 42;
    });
  }

  y2 += 55;
  ctx2.fillStyle = '#0F172A';
  ctx2.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx2.fillText('En Çok Tercih Edilen Spor Aletleri', 64, y2);
  y2 += 20;

  ctx2.fillStyle = '#1E293B';
  ctx2.fillRect(64, y2, pageWidth - 128, 42);
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = 'bold 15px Inter, system-ui, sans-serif';
  ctx2.fillText('Sıra', 84, y2 + 27);
  ctx2.fillText('Ekipman Adı', 160, y2 + 27);
  ctx2.fillText('Bölge', 590, y2 + 27);
  ctx2.fillText('Favori', 820, y2 + 27);
  ctx2.fillText('Toplam Puan', 980, y2 + 27);
  y2 += 42;

  const topEq = analytics.topEquipment.slice(0, 8);
  if (topEq.length === 0) {
    ctx2.fillStyle = '#F8FAFC';
    ctx2.fillRect(64, y2, pageWidth - 128, 44);
    ctx2.fillStyle = '#64748B';
    ctx2.font = '15px Inter, system-ui, sans-serif';
    ctx2.fillText('Henüz ekipman tercih verisi bulunmuyor.', 84, y2 + 28);
    y2 += 44;
  } else {
    topEq.forEach((eq, idx) => {
      ctx2.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      ctx2.fillRect(64, y2, pageWidth - 128, 42);
      ctx2.strokeStyle = '#E2E8F0';
      ctx2.strokeRect(64, y2, pageWidth - 128, 42);

      ctx2.fillStyle = '#0F172A';
      ctx2.font = '15px Inter, system-ui, sans-serif';
      ctx2.fillText(`#${idx + 1}`, 84, y2 + 27);
      ctx2.fillText(truncateCanvasText(ctx2, eq.name, 410), 160, y2 + 27);
      ctx2.fillText(truncateCanvasText(ctx2, eq.zone, 210), 590, y2 + 27);
      ctx2.fillText(String(eq.favoriteCount), 820, y2 + 27);
      ctx2.font = 'bold 15px Inter, system-ui, sans-serif';
      ctx2.fillText(`${eq.totalScore} puan`, 980, y2 + 27);
      y2 += 42;
    });
  }

  y2 += 55;
  ctx2.fillStyle = '#0F172A';
  ctx2.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx2.fillText('Güncel Üyelik Kayıtları (İlk 10 Üye)', 64, y2);
  y2 += 20;

  ctx2.fillStyle = '#1E293B';
  ctx2.fillRect(64, y2, pageWidth - 128, 42);
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = 'bold 15px Inter, system-ui, sans-serif';
  ctx2.fillText('Üye Adı', 84, y2 + 27);
  ctx2.fillText('Paket', 420, y2 + 27);
  ctx2.fillText('Başlangıç', 680, y2 + 27);
  ctx2.fillText('Bitiş', 850, y2 + 27);
  ctx2.fillText('Durum', 1030, y2 + 27);
  y2 += 42;

  memberships.slice(0, 10).forEach((m, idx) => {
    ctx2.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx2.fillRect(64, y2, pageWidth - 128, 40);
    ctx2.strokeStyle = '#E2E8F0';
    ctx2.strokeRect(64, y2, pageWidth - 128, 40);

    ctx2.fillStyle = '#0F172A';
    ctx2.font = '15px Inter, system-ui, sans-serif';
    ctx2.fillText(truncateCanvasText(ctx2, m.memberName, 310), 84, y2 + 26);
    ctx2.fillText(truncateCanvasText(ctx2, m.packageName, 240), 420, y2 + 26);
    ctx2.fillText(m.startDate, 680, y2 + 26);
    ctx2.fillText(m.endDate, 850, y2 + 26);
    ctx2.font = 'bold 15px Inter, system-ui, sans-serif';
    ctx2.fillText(m.status, 1030, y2 + 26);
    y2 += 40;
  });

  ctx2.fillStyle = '#64748B';
  ctx2.font = '14px Inter, system-ui, sans-serif';
  ctx2.fillText(
    'Akın Fitness Salonu · Yönetici Raporlama Sistemi · Sayfa 2 / 2',
    64,
    pageHeight - 40
  );

  const pdfBytes = buildPdfFromJpegPages([
    {
      jpegBytes: dataUrlToUint8Array(c1.toDataURL('image/jpeg', 0.92)),
      width: pageWidth,
      height: pageHeight,
    },
    {
      jpegBytes: dataUrlToUint8Array(c2.toDataURL('image/jpeg', 0.92)),
      width: pageWidth,
      height: pageHeight,
    },
  ]);

  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `akin-fitness-yonetici-raporu-${analytics.todayDateStr}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
