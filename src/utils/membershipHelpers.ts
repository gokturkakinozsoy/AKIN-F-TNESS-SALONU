import type {
  GymCheckInDoc,
  MembershipPackageDoc,
  MembershipPackageId,
  MembershipStatus,
  UserMembershipDoc,
} from '../types/fitness';

export const DEFAULT_MEMBERSHIP_PACKAGES: MembershipPackageDoc[] = [
  {
    packageId: 'monthly',
    name: 'Aylık Standart Üyelik',
    durationMonths: 1,
    priceTry: 1500,
    description: 'Esnek aylık plan ile tüm salon ekipmanlarına ve QR girişe tam erişim.',
    features: [
      'Tüm fitness & kardiyo alanlarına sınırsız giriş',
      'Kişisel QR kod ile hızlı turnike geçişi',
      'Akıllı Antrenman Planı (AI) ve Alet Rehberi erişimi',
    ],
    isActive: true,
  },
  {
    packageId: 'quarterly',
    name: '3 Aylık Gelişim Paketi',
    durationMonths: 3,
    priceTry: 3900,
    description: 'Düzenli spor alışkanlığı oturtmak isteyenler için en dengeli başlangıç.',
    features: [
      'Aylık plana göre %13 daha avantajlı fiyat',
      'Kişisel QR kod & aylık devam sıklığı analizi',
      'Üyelik dondurma hakkı (15 güne kadar)',
      'Eğitmen eşliğinde ilk alet oryantasyonu',
    ],
    isActive: true,
  },
  {
    packageId: 'semiannual',
    name: '6 Aylık Dönüşüm Paketi',
    durationMonths: 6,
    priceTry: 7200,
    description: 'Kas gelişimi ve yağ yakımı hedeflerinde istikrarlı sonuç için 6 aylık plan.',
    features: [
      'Aylık plana göre %20 fiyat avantajı',
      'Kişisel QR kod & haftalık devam takibi',
      'Üyelik dondurma hakkı (30 güne kadar)',
      'Öncelikli eğitmen destek ve program güncellemesi',
    ],
    isActive: true,
  },
  {
    packageId: 'yearly',
    name: 'Yıllık Pro Üyelik',
    durationMonths: 12,
    priceTry: 12900,
    description: 'Tüm yıl boyunca kesintisiz performans, maksimum fiyat avantajı ve tam erişim.',
    features: [
      'En yüksek fiyat avantajı (aylık %28 tasarruf)',
      'Sınırsız QR giriş & yıllık devam karnesi',
      'Üyelik dondurma hakkı (60 güne kadar)',
      'Öncelikli randevu ve kişisel antrenman takibi',
    ],
    isActive: true,
  },
];

export const PACKAGE_DURATION_ORDER: Record<MembershipPackageId, number> = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

export function getTurkeyDateStr(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function getTurkeyTimeStr(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map((part) => Number(part));
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  };
}

/**
 * Verilen YYYY-MM-DD tarihine ay ekleyerek bitiş tarihini hesaplar.
 * Örn: 2026-01-31 + 1 ay => 2026-02-28 (ay sonu taşmasını engeller).
 */
export function addMonthsToDateStr(dateStr: string, months: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const targetTotalMonths = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(targetTotalMonths / 12);
  const targetMonthIndex = targetTotalMonths % 12; // 0-11
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  const mm = String(targetMonthIndex + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysBetween(fromDateStr: string, toDateStr: string): number {
  const a = parseDateParts(fromDateStr);
  const b = parseDateParts(toDateStr);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}

export const daysBetweenDates = diffDaysBetween;

export function formatTurkishDate(
  dateStr?: string,
  locale: string = 'tr-TR'
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '—';
  const { year, month, day } = parseDateParts(dateStr);
  try {
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(locale, {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return dateStr;
  }
}

export function formatCurrencyTry(amount: number): string {
  try {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount} ₺`;
  }
}

export function getEffectiveMembershipStatus(
  membership: UserMembershipDoc | null | undefined,
  todayStr: string = getTurkeyDateStr()
): MembershipStatus | 'yok' {
  if (!membership) return 'yok';
  if (membership.status === 'dondurulmuş') return 'dondurulmuş';
  if (membership.status === 'süresi dolmuş') return 'süresi dolmuş';
  if (membership.endDate && membership.endDate < todayStr) {
    return 'süresi dolmuş';
  }
  return 'aktif';
}

export interface ExpiryReminderInfo {
  type: 'expiring-soon' | 'expired';
  daysLeft: number;
  title: string;
  message: string;
}

export function getExpiryReminderInfo(
  membership: UserMembershipDoc | null | undefined,
  todayStr: string = getTurkeyDateStr()
): ExpiryReminderInfo | null {
  if (!membership) return null;
  const effectiveStatus = getEffectiveMembershipStatus(membership, todayStr);
  const daysLeft = diffDaysBetween(todayStr, membership.endDate);

  if (effectiveStatus === 'süresi dolmuş' || daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft);
    return {
      type: 'expired',
      daysLeft,
      title: 'Üyeliğinizin süresi dolmuş',
      message:
        overdueDays === 0
          ? 'Üyeliğiniz bugün sona erdi. Kesintisiz QR giriş için paketinizi yenileyebilirsiniz.'
          : `Üyeliğinizin bitiş tarihinin üzerinden ${overdueDays} gün geçti. Salona QR giriş yapabilmek için üyeliğinizi yenileyin.`,
    };
  }

  if (effectiveStatus === 'aktif' && daysLeft <= 7) {
    return {
      type: 'expiring-soon',
      daysLeft,
      title:
        daysLeft === 0
          ? 'Üyeliğiniz bugün sona eriyor!'
          : `Üyeliğinizin bitmesine ${daysLeft} gün kaldı`,
      message: `${formatTurkishDate(membership.endDate)} tarihinde sona erecek olan "${membership.packageName}" paketinizi şimdi yenileyerek mevcut bitiş tarihinizin üzerine gün ekleyebilirsiniz.`,
    };
  }

  return null;
}

export function computeRenewalPeriod(
  existingMembership: UserMembershipDoc | null | undefined,
  durationMonths: number,
  todayStr: string = getTurkeyDateStr()
): {
  startDate: string;
  endDate: string;
  transactionType: 'Yeni Üyelik' | 'Üyelik Yenileme';
} {
  if (!existingMembership) {
    return {
      startDate: todayStr,
      endDate: addMonthsToDateStr(todayStr, durationMonths),
      transactionType: 'Yeni Üyelik',
    };
  }

  const effectiveStatus = getEffectiveMembershipStatus(existingMembership, todayStr);
  if (effectiveStatus === 'aktif' && existingMembership.endDate >= todayStr) {
    return {
      startDate: existingMembership.startDate,
      endDate: addMonthsToDateStr(existingMembership.endDate, durationMonths),
      transactionType: 'Üyelik Yenileme',
    };
  }

  return {
    startDate: todayStr,
    endDate: addMonthsToDateStr(todayStr, durationMonths),
    transactionType: 'Üyelik Yenileme',
  };
}

export function buildMemberQrValue(uid: string): string {
  return `AKIN:MEMBER:${uid}`;
}

export function parseMemberQrValue(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  const prefixed = trimmed.match(/^AKIN:MEMBER:([a-zA-Z0-9_\-]{1,128})$/);
  if (prefixed) return prefixed[1];
  if (/^[a-zA-Z0-9_\-]{8,128}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export interface AttendanceStats {
  totalCheckIns: number;
  thisMonthCheckIns: number;
  last30DaysCount: number;
  weeklyFrequency: number;
  lastCheckIn: GymCheckInDoc | null;
}

export function computeAttendanceStats(
  checkIns: GymCheckInDoc[],
  todayStr: string = getTurkeyDateStr()
): AttendanceStats {
  if (checkIns.length === 0) {
    return {
      totalCheckIns: 0,
      thisMonthCheckIns: 0,
      last30DaysCount: 0,
      weeklyFrequency: 0,
      lastCheckIn: null,
    };
  }

  const sorted = [...checkIns].sort((a, b) => {
    if (a.checkInDate !== b.checkInDate) {
      return b.checkInDate.localeCompare(a.checkInDate);
    }
    return (b.checkInTime || '').localeCompare(a.checkInTime || '');
  });

  const currentMonthPrefix = todayStr.slice(0, 7);
  const cutoff30 = addDaysToDateStr(todayStr, -29);
  const cutoff28 = addDaysToDateStr(todayStr, -27);

  let thisMonthCheckIns = 0;
  let last30DaysCount = 0;
  const uniqueDaysLast28 = new Set<string>();

  for (const item of sorted) {
    if (item.checkInDate?.startsWith(currentMonthPrefix)) {
      thisMonthCheckIns += 1;
    }
    if (item.checkInDate >= cutoff30 && item.checkInDate <= todayStr) {
      last30DaysCount += 1;
    }
    if (item.checkInDate >= cutoff28 && item.checkInDate <= todayStr) {
      uniqueDaysLast28.add(item.checkInDate);
    }
  }

  const weeklyFrequency = Number((uniqueDaysLast28.size / 4).toFixed(1));

  return {
    totalCheckIns: sorted.length,
    thisMonthCheckIns,
    last30DaysCount,
    weeklyFrequency,
    lastCheckIn: sorted[0] || null,
  };
}

export function mergeWithDefaultPackages(
  remotePackages: MembershipPackageDoc[]
): MembershipPackageDoc[] {
  const byId = new Map<MembershipPackageId, MembershipPackageDoc>();
  for (const def of DEFAULT_MEMBERSHIP_PACKAGES) {
    byId.set(def.packageId, { ...def });
  }
  for (const remote of remotePackages) {
    if (remote.packageId && byId.has(remote.packageId)) {
      byId.set(remote.packageId, {
        ...byId.get(remote.packageId)!,
        ...remote,
      });
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => a.durationMonths - b.durationMonths
  );
}

export interface AttendanceDayCell {
  date: string;
  dayNum: string;
  shortDay: string;
  checkedIn: boolean;
  count: number;
}

export interface AttendanceStreakSummary {
  currentWeeklyStreak: number;
  bestWeeklyStreak: number;
  activeDaysLast14: number;
  last14Days: AttendanceDayCell[];
}

function getIsoWeekKey(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeAttendanceStreakAndGrid(
  checkIns: GymCheckInDoc[],
  todayStr: string = getTurkeyDateStr()
): AttendanceStreakSummary {
  const countByDate = new Map<string, number>();
  for (const item of checkIns) {
    if (!item.checkInDate || !/^\d{4}-\d{2}-\d{2}$/.test(item.checkInDate)) continue;
    countByDate.set(item.checkInDate, (countByDate.get(item.checkInDate) || 0) + 1);
  }

  const shortWeekdays = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const last14Days: AttendanceDayCell[] = [];
  let activeDaysLast14 = 0;

  for (let i = 13; i >= 0; i--) {
    const dStr = addDaysToDateStr(todayStr, -i);
    const { year, month, day } = parseDateParts(dStr);
    const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const count = countByDate.get(dStr) || 0;
    if (count > 0) activeDaysLast14 += 1;
    last14Days.push({
      date: dStr,
      dayNum: String(day).padStart(2, '0'),
      shortDay: shortWeekdays[utcDay] || '',
      checkedIn: count > 0,
      count,
    });
  }

  // Haftalık seri hesabı (ardışık haftalarda en az 1 giriş)
  const uniqueWeeks = new Set<string>();
  for (const d of countByDate.keys()) {
    uniqueWeeks.add(getIsoWeekKey(d));
  }

  let currentWeeklyStreak = 0;
  let probeDate = todayStr;
  const currentWeek = getIsoWeekKey(todayStr);
  if (!uniqueWeeks.has(currentWeek)) {
    probeDate = addDaysToDateStr(todayStr, -7);
  }
  while (uniqueWeeks.has(getIsoWeekKey(probeDate)) && currentWeeklyStreak < 104) {
    currentWeeklyStreak += 1;
    probeDate = addDaysToDateStr(probeDate, -7);
  }

  let bestWeeklyStreak = currentWeeklyStreak;
  const sortedDates = Array.from(countByDate.keys()).sort();
  if (sortedDates.length > 0) {
    const allWeeksOrder: string[] = [];
    let cursor = sortedDates[0];
    while (cursor <= todayStr && allWeeksOrder.length < 200) {
      const wk = getIsoWeekKey(cursor);
      if (allWeeksOrder[allWeeksOrder.length - 1] !== wk) {
        allWeeksOrder.push(wk);
      }
      cursor = addDaysToDateStr(cursor, 7);
    }
    let running = 0;
    for (const wk of allWeeksOrder) {
      if (uniqueWeeks.has(wk)) {
        running += 1;
        if (running > bestWeeklyStreak) bestWeeklyStreak = running;
      } else {
        running = 0;
      }
    }
  }

  return {
    currentWeeklyStreak,
    bestWeeklyStreak,
    activeDaysLast14,
    last14Days,
  };
}

export function getEffectivePaymentStatus(
  payment: { status: 'ödendi' | 'beklemede' | 'gecikmiş'; dueDate?: string; periodEnd?: string },
  todayStr: string = getTurkeyDateStr()
): 'ödendi' | 'beklemede' | 'gecikmiş' {
  if (payment.status === 'ödendi') return 'ödendi';
  const refDate = payment.dueDate || payment.periodEnd;
  if (refDate && refDate < todayStr) {
    return 'gecikmiş';
  }
  return payment.status;
}

export interface DuesSummary {
  paidCount: number;
  paidTotalTry: number;
  pendingCount: number;
  pendingTotalTry: number;
  overdueCount: number;
  overdueTotalTry: number;
  nextDueDate: string | null;
}

export function computeDuesSummary(
  payments: Array<{
    status: 'ödendi' | 'beklemede' | 'gecikmiş';
    amountTry: number;
    dueDate?: string;
    periodEnd?: string;
  }>,
  todayStr: string = getTurkeyDateStr()
): DuesSummary {
  let paidCount = 0;
  let paidTotalTry = 0;
  let pendingCount = 0;
  let pendingTotalTry = 0;
  let overdueCount = 0;
  let overdueTotalTry = 0;
  let nextDueDate: string | null = null;

  for (const p of payments) {
    const amt = Number(p.amountTry) || 0;
    const eff = getEffectivePaymentStatus(p, todayStr);
    if (eff === 'ödendi') {
      paidCount += 1;
      paidTotalTry += amt;
    } else if (eff === 'gecikmiş') {
      overdueCount += 1;
      overdueTotalTry += amt;
      const d = p.dueDate || p.periodEnd;
      if (d && (!nextDueDate || d < nextDueDate)) nextDueDate = d;
    } else {
      pendingCount += 1;
      pendingTotalTry += amt;
      const d = p.dueDate || p.periodEnd;
      if (d && (!nextDueDate || d < nextDueDate)) nextDueDate = d;
    }
  }

  return {
    paidCount,
    paidTotalTry,
    pendingCount,
    pendingTotalTry,
    overdueCount,
    overdueTotalTry,
    nextDueDate,
  };
}
