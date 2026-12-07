import type { SharedRoutineDoc } from '../MyWorkoutsPage';
import type { FavoriteEquipmentDoc } from '../FavoritesPage';
import { EQUIPMENT_LIST } from '../data/equipment';
import type {
  GymCheckInDoc,
  MembershipPackageId,
  MembershipPaymentDoc,
  PaymentMethod,
  TrainerProgramDoc,
  UserMembershipDoc,
  UserRole,
  WorkoutLogDoc,
} from '../types/fitness';
import {
  addDaysToDateStr,
  diffDaysBetween,
  getEffectiveMembershipStatus,
  getTurkeyDateStr,
} from './membershipHelpers';

export type AdminDateRangePreset =
  | '7d'
  | '14d'
  | '30d'
  | '3m'
  | '6m'
  | 'all'
  | 'custom';

export interface AdminDateRangeFilter {
  preset: AdminDateRangePreset;
  startDate?: string;
  endDate?: string;
}

export interface AdminAnalyticsUserInput {
  userId: string;
  displayName: string;
  rol: UserRole;
  createdAtSeconds?: number;
  updatedAtSeconds?: number;
}

export interface MonthlyRevenuePoint {
  monthKey: string; // YYYY-MM
  label: string;
  revenueTry: number;
  txCount: number;
  newCount: number;
  renewalCount: number;
  newRevenueTry: number;
  renewalRevenueTry: number;
}

export interface RegistrationPoint {
  key: string; // YYYY-MM or YYYY-MM-DD
  label: string;
  fullLabel: string;
  newUsers: number;
  newMemberships: number;
  exactUsers: number;
  inferredUsers: number;
}

export interface VisitTrendPoint {
  key: string; // YYYY-MM-DD or YYYY-MM
  label: string;
  fullLabel: string;
  totalVisits: number;
  qrVisits: number;
  manualVisits: number;
  uniqueVisitors: number;
}

export interface TopProgramStat {
  key: string;
  title: string;
  category: string;
  completedSessions: number;
  totalSets: number;
  totalMinutes: number;
  communityLikes: number;
  communityCount: number;
  trainerAssignedCount: number;
  score: number;
}

export interface TopEquipmentStat {
  key: string;
  name: string;
  zone: string;
  favoriteCount: number;
  routineMentions: number;
  trainerMentions: number;
  totalScore: number;
}

export interface PaymentMethodBreakdownItem {
  method: PaymentMethod;
  count: number;
  revenueTry: number;
  pct: number;
}

export interface PackageBreakdownItem {
  packageId: MembershipPackageId;
  packageName: string;
  activeMembers: number;
  paymentCount: number;
  revenueTry: number;
  pct: number;
}

export interface AdminOverviewAnalytics {
  todayDateStr: string;
  currentMonthKey: string;
  appliedDateRange: {
    preset: AdminDateRangePreset;
    startDate: string | null;
    endDate: string | null;
  };
  memberCounts: {
    totalUsers: number;
    regularMembers: number;
    trainers: number;
    admins: number;
  };
  membershipCounts: {
    totalRecords: number;
    active: number;
    expired: number;
    frozen: number;
    expiringSoon: number;
    noMembershipUsers: number;
    activeRatePct: number;
  };
  visitStats: {
    todayVisits: number;
    monthVisits: number;
    totalVisits: number;
    uniqueMonthlyVisitors: number;
    qrScanCount: number;
    manualEntryCount: number;
    dailyAvgLast14: number;
    dailySeries: VisitTrendPoint[];
    monthlySeries: VisitTrendPoint[];
  };
  revenueStats: {
    currentMonthRevenueTry: number;
    previousMonthRevenueTry: number;
    monthDeltaPct: number | null;
    totalRevenueTry: number;
    totalPaymentsCount: number;
    avgTicketTry: number;
    newMembershipRevenueTry: number;
    renewalRevenueTry: number;
    monthlySeries: MonthlyRevenuePoint[];
    paymentMethods: PaymentMethodBreakdownItem[];
    packageBreakdown: PackageBreakdownItem[];
  };
  registrationStats: {
    newTodayUsers: number;
    newThisMonthUsers: number;
    newLast30DaysUsers: number;
    newThisMonthMemberships: number;
    exactTimestampUsers: number;
    inferredLegacyUsers: number;
    monthlySeries: RegistrationPoint[];
    dailySeries: RegistrationPoint[];
  };
  topPrograms: TopProgramStat[];
  topEquipment: TopEquipmentStat[];
}

function getTurkeyDateKeyFromSeconds(seconds?: number): string | null {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return null;
  return getTurkeyDateStr(new Date(seconds * 1000));
}

function getLastNMonthKeys(currentMonthKey: string, count: number): string[] {
  const [yStr, mStr] = currentMonthKey.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const totalMonths = y * 12 + (m - 1) - i;
    const ty = Math.floor(totalMonths / 12);
    const tm = (totalMonths % 12) + 1;
    keys.push(`${ty}-${String(tm).padStart(2, '0')}`);
  }
  return keys;
}

function formatMonthShortLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  try {
    return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('tr-TR', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
  } catch {
    return monthKey;
  }
}

function formatDayShortLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}.${parts[1]}`;
}

function normalizeTitleKey(raw: string): string {
  return raw
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ');
}

const EQUIPMENT_LOOKUP = new Map<string, { id: string; name: string; zone: string }>();
for (const eq of EQUIPMENT_LIST) {
  const entry = { id: eq.id, name: eq.name, zone: eq.zone };
  EQUIPMENT_LOOKUP.set(eq.id.toLocaleLowerCase('tr-TR'), entry);
  EQUIPMENT_LOOKUP.set(normalizeTitleKey(eq.name), entry);
}

function resolveEquipmentMeta(
  rawIdOrName: string,
  fallbackZone?: string
): { key: string; name: string; zone: string } | null {
  const trimmed = rawIdOrName.trim();
  if (!trimmed) return null;
  const normalized = normalizeTitleKey(trimmed);
  const direct = EQUIPMENT_LOOKUP.get(normalized);
  if (direct) {
    return { key: direct.id, name: direct.name, zone: direct.zone };
  }
  for (const eq of EQUIPMENT_LIST) {
    const eqNorm = normalizeTitleKey(eq.name);
    if (eqNorm.includes(normalized) || normalized.includes(eqNorm)) {
      return { key: eq.id, name: eq.name, zone: eq.zone };
    }
  }
  return {
    key: normalized,
    name: trimmed,
    zone: fallbackZone?.trim() || 'Genel Alan',
  };
}

function enumerateMonthKeys(startMonthKey: string, endMonthKey: string, maxMonths = 24): string[] {
  const [sy, sm] = startMonthKey.split('-').map(Number);
  const [ey, em] = endMonthKey.split('-').map(Number);
  if (!Number.isFinite(sy) || !Number.isFinite(sm) || !Number.isFinite(ey) || !Number.isFinite(em)) {
    return [endMonthKey];
  }
  const startTotal = sy * 12 + (sm - 1);
  const endTotal = ey * 12 + (em - 1);
  const clampedStart = Math.max(startTotal, endTotal - (maxMonths - 1));
  const keys: string[] = [];
  for (let t = clampedStart; t <= endTotal; t++) {
    const ty = Math.floor(t / 12);
    const tm = (t % 12) + 1;
    keys.push(`${ty}-${String(tm).padStart(2, '0')}`);
  }
  return keys.length > 0 ? keys : [endMonthKey];
}

function enumerateDayKeys(startDate: string, endDate: string, maxDays = 45): string[] {
  const totalSpan = diffDaysBetween(startDate, endDate);
  const span = Math.max(0, Math.min(maxDays - 1, totalSpan));
  const effectiveStart = addDaysToDateStr(endDate, -span);
  const keys: string[] = [];
  for (let i = 0; i <= span; i++) {
    keys.push(addDaysToDateStr(effectiveStart, i));
  }
  return keys;
}

function isIsoDate(val?: string): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

export function resolveAdminDateRangeBounds(
  dateRange: AdminDateRangeFilter | undefined,
  todayDateStr: string,
  earliestKnownDate?: string | null
): {
  preset: AdminDateRangePreset;
  startDate: string | null;
  endDate: string | null;
  dayKeys: string[];
  monthKeys: string[];
  isFiltered: boolean;
} {
  const currentMonthKey = todayDateStr.slice(0, 7);
  const preset: AdminDateRangePreset = dateRange?.preset || '6m';

  // Default behavior ('6m' omitted or explicitly selected when no custom filter)
  if (!dateRange) {
    const dayKeys: string[] = [];
    for (let i = 13; i >= 0; i--) {
      dayKeys.push(addDaysToDateStr(todayDateStr, -i));
    }
    return {
      preset: '6m',
      startDate: null,
      endDate: null,
      dayKeys,
      monthKeys: getLastNMonthKeys(currentMonthKey, 6),
      isFiltered: false,
    };
  }

  if (preset === '7d' || preset === '14d' || preset === '30d') {
    const daysBack = preset === '7d' ? 6 : preset === '14d' ? 13 : 29;
    const startDate = addDaysToDateStr(todayDateStr, -daysBack);
    const endDate = todayDateStr;
    return {
      preset,
      startDate,
      endDate,
      dayKeys: enumerateDayKeys(startDate, endDate, 31),
      monthKeys: enumerateMonthKeys(startDate.slice(0, 7), endDate.slice(0, 7)),
      isFiltered: true,
    };
  }

  if (preset === '3m') {
    const monthKeys = getLastNMonthKeys(currentMonthKey, 3);
    const startDate = `${monthKeys[0]}-01`;
    const endDate = todayDateStr;
    return {
      preset,
      startDate,
      endDate,
      dayKeys: enumerateDayKeys(addDaysToDateStr(todayDateStr, -29), endDate, 30),
      monthKeys,
      isFiltered: true,
    };
  }

  if (preset === '6m') {
    const monthKeys = getLastNMonthKeys(currentMonthKey, 6);
    const startDate = `${monthKeys[0]}-01`;
    const endDate = todayDateStr;
    return {
      preset,
      startDate,
      endDate,
      dayKeys: enumerateDayKeys(addDaysToDateStr(todayDateStr, -13), endDate, 14),
      monthKeys,
      isFiltered: true,
    };
  }

  if (preset === 'custom') {
    let start = isIsoDate(dateRange.startDate)
      ? dateRange.startDate
      : addDaysToDateStr(todayDateStr, -13);
    let end = isIsoDate(dateRange.endDate) ? dateRange.endDate : todayDateStr;
    if (start > end) {
      [start, end] = [end, start];
    }
    return {
      preset,
      startDate: start,
      endDate: end,
      dayKeys: enumerateDayKeys(start, end, 45),
      monthKeys: enumerateMonthKeys(start.slice(0, 7), end.slice(0, 7)),
      isFiltered: true,
    };
  }

  // 'all'
  const fallbackStartMonth = getLastNMonthKeys(currentMonthKey, 6)[0];
  const minMonth =
    earliestKnownDate && earliestKnownDate.slice(0, 7) < fallbackStartMonth
      ? earliestKnownDate.slice(0, 7)
      : fallbackStartMonth;
  return {
    preset: 'all',
    startDate: null,
    endDate: null,
    dayKeys: enumerateDayKeys(addDaysToDateStr(todayDateStr, -29), todayDateStr, 30),
    monthKeys: enumerateMonthKeys(minMonth, currentMonthKey, 24),
    isFiltered: false,
  };
}

export interface BuildAdminOverviewInput {
  registeredUsers: AdminAnalyticsUserInput[];
  memberships: UserMembershipDoc[];
  payments: MembershipPaymentDoc[];
  checkIns: GymCheckInDoc[];
  sharedRoutines: SharedRoutineDoc[];
  trainerPrograms: TrainerProgramDoc[];
  workoutLogs: WorkoutLogDoc[];
  favoriteEquipments: FavoriteEquipmentDoc[];
  todayDateStr?: string;
  dateRange?: AdminDateRangeFilter;
}

export function buildAdminOverviewAnalytics(
  input: BuildAdminOverviewInput
): AdminOverviewAnalytics {
  const todayDateStr = input.todayDateStr || getTurkeyDateStr();
  const currentMonthKey = todayDateStr.slice(0, 7);

  let earliestKnownDate: string | null = null;
  const noteKnownDate = (d?: string | null) => {
    if (!isIsoDate(d || undefined)) return;
    if (!earliestKnownDate || (d as string) < earliestKnownDate) {
      earliestKnownDate = d as string;
    }
  };
  for (const chk of input.checkIns) noteKnownDate(chk.checkInDate);
  for (const pay of input.payments) {
    noteKnownDate(
      getTurkeyDateKeyFromSeconds(pay.createdAt?.seconds) || pay.periodStart
    );
  }

  const bounds = resolveAdminDateRangeBounds(
    input.dateRange,
    todayDateStr,
    earliestKnownDate
  );
  const activeMonthKeys = bounds.monthKeys;
  const activeDayKeys = bounds.dayKeys;
  const previousMonthKey =
    activeMonthKeys.length >= 2
      ? activeMonthKeys[activeMonthKeys.length - 2]
      : '';
  const inDateRange = (dateStr?: string | null): boolean => {
    if (!bounds.isFiltered) return true;
    if (!dateStr) return false;
    if (bounds.startDate && dateStr < bounds.startDate) return false;
    if (bounds.endDate && dateStr > bounds.endDate) return false;
    return true;
  };

  // 1. Toplam üye sayısı (rol bazlı)
  let regularMembers = 0;
  let trainers = 0;
  let admins = 0;
  for (const u of input.registeredUsers) {
    if (u.rol === 'yonetici') admins += 1;
    else if (u.rol === 'antrenor') trainers += 1;
    else regularMembers += 1;
  }
  const totalUsers = input.registeredUsers.length;

  // 2. Üyelik durumu istatistikleri
  let active = 0;
  let expired = 0;
  let frozen = 0;
  let expiringSoon = 0;
  const membershipUserIds = new Set<string>();
  const activePackageCountMap = new Map<MembershipPackageId, number>();

  for (const mem of input.memberships) {
    if (mem.userId) membershipUserIds.add(mem.userId);
    const effectiveStatus = getEffectiveMembershipStatus(mem, todayDateStr);
    if (effectiveStatus === 'aktif') {
      active += 1;
      activePackageCountMap.set(
        mem.packageId,
        (activePackageCountMap.get(mem.packageId) || 0) + 1
      );
      if (mem.endDate) {
        const daysLeft = diffDaysBetween(todayDateStr, mem.endDate);
        if (daysLeft >= 0 && daysLeft <= 7) {
          expiringSoon += 1;
        }
      }
    } else if (effectiveStatus === 'dondurulmuş') {
      frozen += 1;
    } else {
      expired += 1;
    }
  }

  const totalRecords = input.memberships.length;
  const activeRatePct =
    totalRecords > 0 ? Math.round((active / totalRecords) * 100) : 0;
  const noMembershipUsers = Math.max(0, regularMembers - membershipUserIds.size);

  // 3. Günlük ve aylık salon ziyaretleri
  let todayVisits = 0;
  let monthVisits = 0;
  let qrScanCount = 0;
  let manualEntryCount = 0;
  const uniqueMonthlyVisitorIds = new Set<string>();

  const dailyVisitBuckets = new Map<
    string,
    { total: number; qr: number; manual: number; users: Set<string> }
  >();
  for (const key of activeDayKeys) {
    dailyVisitBuckets.set(key, {
      total: 0,
      qr: 0,
      manual: 0,
      users: new Set<string>(),
    });
  }

  const monthlyVisitBuckets = new Map<
    string,
    { total: number; qr: number; manual: number; users: Set<string> }
  >();
  for (const mk of activeMonthKeys) {
    monthlyVisitBuckets.set(mk, {
      total: 0,
      qr: 0,
      manual: 0,
      users: new Set<string>(),
    });
  }

  let periodTotalVisits = 0;

  for (const chk of input.checkIns) {
    const dateKey = chk.checkInDate || '';
    const monthKey = dateKey.slice(0, 7);
    const isQr = chk.entryMethod === 'QR Okuma';
    const included = inDateRange(dateKey);

    if (included) {
      periodTotalVisits += 1;
      if (isQr) qrScanCount += 1;
      else manualEntryCount += 1;
    }

    if (dateKey === todayDateStr) todayVisits += 1;
    if (monthKey === currentMonthKey) {
      monthVisits += 1;
      if (chk.userId) uniqueMonthlyVisitorIds.add(chk.userId);
    }

    const dayBucket = dailyVisitBuckets.get(dateKey);
    if (dayBucket && included) {
      dayBucket.total += 1;
      if (isQr) dayBucket.qr += 1;
      else dayBucket.manual += 1;
      if (chk.userId) dayBucket.users.add(chk.userId);
    }

    const monthBucket = monthlyVisitBuckets.get(monthKey);
    if (monthBucket && included) {
      monthBucket.total += 1;
      if (isQr) monthBucket.qr += 1;
      else monthBucket.manual += 1;
      if (chk.userId) monthBucket.users.add(chk.userId);
    }
  }

  const dailySeries: VisitTrendPoint[] = activeDayKeys.map((key) => {
    const b = dailyVisitBuckets.get(key)!;
    return {
      key,
      label: formatDayShortLabel(key),
      fullLabel: key,
      totalVisits: b.total,
      qrVisits: b.qr,
      manualVisits: b.manual,
      uniqueVisitors: b.users.size,
    };
  });

  const monthlyVisitSeries: VisitTrendPoint[] = activeMonthKeys.map((key) => {
    const b = monthlyVisitBuckets.get(key)!;
    return {
      key,
      label: formatMonthShortLabel(key),
      fullLabel: formatMonthShortLabel(key),
      totalVisits: b.total,
      qrVisits: b.qr,
      manualVisits: b.manual,
      uniqueVisitors: b.users.size,
    };
  });

  const dailySeriesSum = dailySeries.reduce((acc, p) => acc + p.totalVisits, 0);
  const dailyAvgLast14 = Number(
    (dailySeriesSum / Math.max(1, dailySeries.length)).toFixed(1)
  );

  // 4. Aylık gelir ve ödeme istatistikleri
  let currentMonthRevenueTry = 0;
  let previousMonthRevenueTry = 0;
  let totalRevenueTry = 0;
  let newMembershipRevenueTry = 0;
  let renewalRevenueTry = 0;

  const monthlyRevenueMap = new Map<string, MonthlyRevenuePoint>();
  for (const mk of activeMonthKeys) {
    monthlyRevenueMap.set(mk, {
      monthKey: mk,
      label: formatMonthShortLabel(mk),
      revenueTry: 0,
      txCount: 0,
      newCount: 0,
      renewalCount: 0,
      newRevenueTry: 0,
      renewalRevenueTry: 0,
    });
  }

  const methodAgg = new Map<PaymentMethod, { count: number; revenueTry: number }>([
    ['Kredi / Banka Kartı', { count: 0, revenueTry: 0 }],
    ['Havale / EFT', { count: 0, revenueTry: 0 }],
    ['Salon Veznesi', { count: 0, revenueTry: 0 }],
  ]);

  const packageAgg = new Map<
    MembershipPackageId,
    { name: string; count: number; revenueTry: number }
  >([
    ['monthly', { name: 'Aylık Standart Üyelik', count: 0, revenueTry: 0 }],
    ['quarterly', { name: '3 Aylık Gelişim Paketi', count: 0, revenueTry: 0 }],
    ['semiannual', { name: '6 Aylık Dönüşüm Paketi', count: 0, revenueTry: 0 }],
    ['yearly', { name: 'Yıllık Pro Üyelik', count: 0, revenueTry: 0 }],
  ]);

  const paidPayments = input.payments.filter((p) => p.status === 'ödendi');
  const filteredPaidPayments: MembershipPaymentDoc[] = [];

  for (const pay of paidPayments) {
    const amount = Number(pay.amountTry) || 0;
    const payDateKey =
      getTurkeyDateKeyFromSeconds(pay.createdAt?.seconds) ||
      (pay.periodStart && /^\d{4}-\d{2}-\d{2}$/.test(pay.periodStart)
        ? pay.periodStart
        : '');
    const payMonthKey = payDateKey.slice(0, 7);

    if (payMonthKey === currentMonthKey) currentMonthRevenueTry += amount;
    if (payMonthKey === previousMonthKey) previousMonthRevenueTry += amount;

    if (!inDateRange(payDateKey)) continue;
    filteredPaidPayments.push(pay);

    totalRevenueTry += amount;

    if (pay.transactionType === 'Yeni Üyelik') {
      newMembershipRevenueTry += amount;
    } else {
      renewalRevenueTry += amount;
    }

    const bucket = monthlyRevenueMap.get(payMonthKey);
    if (bucket) {
      bucket.revenueTry += amount;
      bucket.txCount += 1;
      if (pay.transactionType === 'Yeni Üyelik') {
        bucket.newCount += 1;
        bucket.newRevenueTry += amount;
      } else {
        bucket.renewalCount += 1;
        bucket.renewalRevenueTry += amount;
      }
    }

    const mEntry = methodAgg.get(pay.paymentMethod) || { count: 0, revenueTry: 0 };
    mEntry.count += 1;
    mEntry.revenueTry += amount;
    methodAgg.set(pay.paymentMethod, mEntry);

    const pEntry = packageAgg.get(pay.packageId) || {
      name: pay.packageName || pay.packageId,
      count: 0,
      revenueTry: 0,
    };
    if (pay.packageName) pEntry.name = pay.packageName;
    pEntry.count += 1;
    pEntry.revenueTry += amount;
    packageAgg.set(pay.packageId, pEntry);
  }

  const monthDeltaPct =
    previousMonthRevenueTry > 0
      ? Math.round(
          ((currentMonthRevenueTry - previousMonthRevenueTry) /
            previousMonthRevenueTry) *
            100
        )
      : null;

  const avgTicketTry =
    filteredPaidPayments.length > 0
      ? Math.round(totalRevenueTry / filteredPaidPayments.length)
      : 0;

  const paymentMethods: PaymentMethodBreakdownItem[] = Array.from(
    methodAgg.entries()
  )
    .map(([method, agg]) => ({
      method,
      count: agg.count,
      revenueTry: agg.revenueTry,
      pct:
        totalRevenueTry > 0
          ? Math.round((agg.revenueTry / totalRevenueTry) * 100)
          : 0,
    }))
    .sort((a, b) => b.revenueTry - a.revenueTry);

  const packageOrder: MembershipPackageId[] = [
    'monthly',
    'quarterly',
    'semiannual',
    'yearly',
  ];
  const packageBreakdown: PackageBreakdownItem[] = packageOrder.map((pkgId) => {
    const agg = packageAgg.get(pkgId)!;
    return {
      packageId: pkgId,
      packageName: agg.name,
      activeMembers: activePackageCountMap.get(pkgId) || 0,
      paymentCount: agg.count,
      revenueTry: agg.revenueTry,
      pct:
        totalRevenueTry > 0
          ? Math.round((agg.revenueTry / totalRevenueTry) * 100)
          : 0,
    };
  });

  // 5. Yeni üye kayıt grafiği
  // Eski hesaplarda users.createdAt yoksa en erken üyelik / ödeme / updatedAt tarihinden çıkarım yapılır.
  const earliestUserDateFallback = new Map<string, string>();
  const registerFallbackCandidate = (uid: string, dateStr?: string | null) => {
    if (!uid || !dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
    const prev = earliestUserDateFallback.get(uid);
    if (!prev || dateStr < prev) {
      earliestUserDateFallback.set(uid, dateStr);
    }
  };

  for (const mem of input.memberships) {
    const createdSeconds = (mem.createdAt as { seconds?: number } | undefined)
      ?.seconds;
    registerFallbackCandidate(
      mem.userId,
      getTurkeyDateKeyFromSeconds(createdSeconds) || mem.startDate
    );
  }
  for (const pay of input.payments) {
    registerFallbackCandidate(
      pay.userId,
      getTurkeyDateKeyFromSeconds(pay.createdAt?.seconds) || pay.periodStart
    );
  }

  const regMonthMap = new Map<
    string,
    { newUsers: number; newMemberships: number; exact: number; inferred: number }
  >();
  for (const mk of activeMonthKeys) {
    regMonthMap.set(mk, {
      newUsers: 0,
      newMemberships: 0,
      exact: 0,
      inferred: 0,
    });
  }

  const regDayMap = new Map<
    string,
    { newUsers: number; newMemberships: number; exact: number; inferred: number }
  >();
  for (const dk of activeDayKeys) {
    regDayMap.set(dk, {
      newUsers: 0,
      newMemberships: 0,
      exact: 0,
      inferred: 0,
    });
  }

  const cutoff30DateStr = addDaysToDateStr(todayDateStr, -29);
  let newTodayUsers = 0;
  let newThisMonthUsers = 0;
  let newLast30DaysUsers = 0;
  let exactTimestampUsers = 0;
  let inferredLegacyUsers = 0;

  for (const u of input.registeredUsers) {
    const exactDate = getTurkeyDateKeyFromSeconds(u.createdAtSeconds);
    const fallbackDate =
      earliestUserDateFallback.get(u.userId) ||
      getTurkeyDateKeyFromSeconds(u.updatedAtSeconds);
    const resolvedDate = exactDate || fallbackDate;
    const isExact = Boolean(exactDate);

    if (isExact) exactTimestampUsers += 1;
    else if (resolvedDate) inferredLegacyUsers += 1;

    if (!resolvedDate) continue;

    if (resolvedDate === todayDateStr) {
      newTodayUsers += 1;
    }
    if (resolvedDate.slice(0, 7) === currentMonthKey) {
      newThisMonthUsers += 1;
    }
    if (resolvedDate >= cutoff30DateStr && resolvedDate <= todayDateStr) {
      newLast30DaysUsers += 1;
    }

    if (!inDateRange(resolvedDate)) continue;

    const mBucket = regMonthMap.get(resolvedDate.slice(0, 7));
    if (mBucket) {
      mBucket.newUsers += 1;
      if (isExact) mBucket.exact += 1;
      else mBucket.inferred += 1;
    }

    const dBucket = regDayMap.get(resolvedDate);
    if (dBucket) {
      dBucket.newUsers += 1;
      if (isExact) dBucket.exact += 1;
      else dBucket.inferred += 1;
    }
  }

  let newThisMonthMemberships = 0;
  for (const pay of paidPayments) {
    if (pay.transactionType !== 'Yeni Üyelik') continue;
    const payDateKey =
      getTurkeyDateKeyFromSeconds(pay.createdAt?.seconds) || pay.periodStart;
    if (!payDateKey) continue;
    if (payDateKey.slice(0, 7) === currentMonthKey) {
      newThisMonthMemberships += 1;
    }
    if (!inDateRange(payDateKey)) continue;
    const mBucket = regMonthMap.get(payDateKey.slice(0, 7));
    if (mBucket) mBucket.newMemberships += 1;
    const dBucket = regDayMap.get(payDateKey);
    if (dBucket) dBucket.newMemberships += 1;
  }

  const registrationMonthlySeries: RegistrationPoint[] = activeMonthKeys.map(
    (mk) => {
      const b = regMonthMap.get(mk)!;
      return {
        key: mk,
        label: formatMonthShortLabel(mk),
        fullLabel: formatMonthShortLabel(mk),
        newUsers: b.newUsers,
        newMemberships: b.newMemberships,
        exactUsers: b.exact,
        inferredUsers: b.inferred,
      };
    }
  );

  const registrationDailySeries: RegistrationPoint[] = activeDayKeys.map(
    (dk) => {
      const b = regDayMap.get(dk)!;
      return {
        key: dk,
        label: formatDayShortLabel(dk),
        fullLabel: dk,
        newUsers: b.newUsers,
        newMemberships: b.newMemberships,
        exactUsers: b.exact,
        inferredUsers: b.inferred,
      };
    }
  );

  // 6. En çok kullanılan antrenman programları
  const programMap = new Map<string, TopProgramStat>();
  const ensureProgramEntry = (title: string, category: string) => {
    const cleanTitle = title.trim() || 'İsimsiz Program';
    const key = normalizeTitleKey(cleanTitle);
    const existing = programMap.get(key);
    if (existing) {
      if (existing.category === 'Genel' && category) {
        existing.category = category;
      }
      return existing;
    }
    const created: TopProgramStat = {
      key,
      title: cleanTitle,
      category: category || 'Kuvvet',
      completedSessions: 0,
      totalSets: 0,
      totalMinutes: 0,
      communityLikes: 0,
      communityCount: 0,
      trainerAssignedCount: 0,
      score: 0,
    };
    programMap.set(key, created);
    return created;
  };

  for (const log of input.workoutLogs) {
    if (!inDateRange(log.performedDate)) continue;
    const entry = ensureProgramEntry(log.routineTitle, log.category);
    entry.completedSessions += 1;
    entry.totalSets += Number(log.completedSets) || 0;
    entry.totalMinutes += Number(log.durationMin) || 0;
  }

  for (const routine of input.sharedRoutines) {
    const entry = ensureProgramEntry(routine.title, routine.category);
    const likes = (routine as SharedRoutineDoc & { likesCount?: number })
      .likesCount;
    entry.communityCount += 1;
    entry.communityLikes += Number(likes) || 0;
  }

  for (const tp of input.trainerPrograms) {
    const entry = ensureProgramEntry(tp.title, tp.category);
    entry.trainerAssignedCount += 1;
  }

  const topPrograms = Array.from(programMap.values())
    .map((p) => ({
      ...p,
      score:
        p.completedSessions * 5 +
        p.trainerAssignedCount * 4 +
        p.communityLikes * 2 +
        p.communityCount,
    }))
    .sort((a, b) => b.score - a.score || b.completedSessions - a.completedSessions)
    .slice(0, 12);

  // 7. En çok tercih edilen spor aletleri
  const equipmentMap = new Map<string, TopEquipmentStat>();
  const ensureEquipmentEntry = (raw: string, fallbackZone?: string) => {
    const meta = resolveEquipmentMeta(raw, fallbackZone);
    if (!meta) return null;
    const existing = equipmentMap.get(meta.key);
    if (existing) return existing;
    const created: TopEquipmentStat = {
      key: meta.key,
      name: meta.name,
      zone: meta.zone,
      favoriteCount: 0,
      routineMentions: 0,
      trainerMentions: 0,
      totalScore: 0,
    };
    equipmentMap.set(meta.key, created);
    return created;
  };

  for (const fav of input.favoriteEquipments) {
    const entry = ensureEquipmentEntry(
      fav.equipmentId || fav.name,
      fav.zone
    );
    if (entry) entry.favoriteCount += 1;
  }

  for (const routine of input.sharedRoutines) {
    for (const eq of routine.equipments || []) {
      const entry = ensureEquipmentEntry(eq);
      if (entry) entry.routineMentions += 1;
    }
  }

  for (const tp of input.trainerPrograms) {
    for (const eq of tp.equipments || []) {
      const entry = ensureEquipmentEntry(eq);
      if (entry) entry.trainerMentions += 1;
    }
  }

  const topEquipment = Array.from(equipmentMap.values())
    .map((eq) => ({
      ...eq,
      totalScore:
        eq.favoriteCount * 3 + eq.trainerMentions * 2 + eq.routineMentions,
    }))
    .sort((a, b) => b.totalScore - a.totalScore || b.favoriteCount - a.favoriteCount)
    .slice(0, 12);

  return {
    todayDateStr,
    currentMonthKey,
    appliedDateRange: {
      preset: bounds.preset,
      startDate: bounds.startDate,
      endDate: bounds.endDate,
    },
    memberCounts: {
      totalUsers,
      regularMembers,
      trainers,
      admins,
    },
    membershipCounts: {
      totalRecords,
      active,
      expired,
      frozen,
      expiringSoon,
      noMembershipUsers,
      activeRatePct,
    },
    visitStats: {
      todayVisits,
      monthVisits,
      totalVisits: periodTotalVisits,
      uniqueMonthlyVisitors: uniqueMonthlyVisitorIds.size,
      qrScanCount,
      manualEntryCount,
      dailyAvgLast14,
      dailySeries,
      monthlySeries: monthlyVisitSeries,
    },
    revenueStats: {
      currentMonthRevenueTry,
      previousMonthRevenueTry,
      monthDeltaPct,
      totalRevenueTry,
      totalPaymentsCount: filteredPaidPayments.length,
      avgTicketTry,
      newMembershipRevenueTry,
      renewalRevenueTry,
      monthlySeries: Array.from(monthlyRevenueMap.values()),
      paymentMethods,
      packageBreakdown,
    },
    registrationStats: {
      newTodayUsers,
      newThisMonthUsers,
      newLast30DaysUsers,
      newThisMonthMemberships,
      exactTimestampUsers,
      inferredLegacyUsers,
      monthlySeries: registrationMonthlySeries,
      dailySeries: registrationDailySeries,
    },
    topPrograms,
    topEquipment,
  };
}
