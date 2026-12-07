import { describe, expect, it } from 'vitest';
import {
  addMonthsToDateStr,
  buildMemberQrValue,
  computeAttendanceStats,
  computeRenewalPeriod,
  diffDaysBetween,
  getEffectiveMembershipStatus,
  getExpiryReminderInfo,
  parseMemberQrValue,
} from '../../src/utils/membershipHelpers';
import {
  formatPrivacyAuthorName,
  inferRoutineGoal,
  matchesDurationFilter,
} from '../../src/utils/exploreHelpers';
import type { ExploreRoutineDoc, UserMembershipDoc } from '../../src/types/fitness';

describe('membershipHelpers', () => {
  it('addMonthsToDateStr handles month-end overflow safely', () => {
    expect(addMonthsToDateStr('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsToDateStr('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsToDateStr('2026-10-15', 3)).toBe('2027-01-15');
  });

  it('diffDaysBetween computes exact calendar day difference', () => {
    expect(diffDaysBetween('2026-03-01', '2026-03-10')).toBe(9);
    expect(diffDaysBetween('2026-03-10', '2026-03-05')).toBe(-5);
  });

  it('getEffectiveMembershipStatus and getExpiryReminderInfo evaluate status and deadlines accurately', () => {
    const baseMembership: UserMembershipDoc = {
      id: 'active',
      userId: 'user1',
      memberName: 'Deniz Kaya',
      packageId: 'monthly',
      packageName: 'Aylık Standart Üyelik',
      durationMonths: 1,
      priceTry: 1500,
      startDate: '2026-05-01',
      endDate: '2026-06-01',
      status: 'aktif',
    };

    expect(getEffectiveMembershipStatus(null, '2026-05-20')).toBe('yok');
    expect(getEffectiveMembershipStatus(baseMembership, '2026-05-20')).toBe('aktif');
    expect(getEffectiveMembershipStatus(baseMembership, '2026-06-05')).toBe('süresi dolmuş');
    expect(
      getEffectiveMembershipStatus({ ...baseMembership, status: 'dondurulmuş' }, '2026-05-20')
    ).toBe('dondurulmuş');

    expect(getExpiryReminderInfo(baseMembership, '2026-05-20')).toBeNull();
    const soon = getExpiryReminderInfo(baseMembership, '2026-05-28');
    expect(soon?.type).toBe('expiring-soon');
    expect(soon?.daysLeft).toBe(4);

    const expired = getExpiryReminderInfo(baseMembership, '2026-06-05');
    expect(expired?.type).toBe('expired');
    expect(expired?.daysLeft).toBe(-4);
  });

  it('computeRenewalPeriod extends active membership end date or starts today when expired', () => {
    const activeMembership: UserMembershipDoc = {
      id: 'active',
      userId: 'u1',
      memberName: 'Test',
      packageId: 'monthly',
      packageName: 'Aylık',
      durationMonths: 1,
      priceTry: 1500,
      startDate: '2026-05-01',
      endDate: '2026-06-01',
      status: 'aktif',
    };

    expect(computeRenewalPeriod(null, 3, '2026-05-20')).toEqual({
      startDate: '2026-05-20',
      endDate: '2026-08-20',
      transactionType: 'Yeni Üyelik',
    });

    expect(computeRenewalPeriod(activeMembership, 3, '2026-05-20')).toEqual({
      startDate: '2026-05-01',
      endDate: '2026-09-01',
      transactionType: 'Üyelik Yenileme',
    });

    expect(computeRenewalPeriod(activeMembership, 1, '2026-06-10')).toEqual({
      startDate: '2026-06-10',
      endDate: '2026-07-10',
      transactionType: 'Üyelik Yenileme',
    });
  });

  it('buildMemberQrValue and parseMemberQrValue parse valid QR payloads and reject invalid ones', () => {
    const qr = buildMemberQrValue('abc_123456');
    expect(qr).toBe('AKIN:MEMBER:abc_123456');
    expect(parseMemberQrValue(qr)).toBe('abc_123456');
    expect(parseMemberQrValue('  rawUserUid99  ')).toBe('rawUserUid99');
    expect(parseMemberQrValue('bad')).toBeNull();
    expect(parseMemberQrValue('AKIN:MEMBER:invalid space')).toBeNull();
  });

  it('computeAttendanceStats computes totals, monthly counts, weekly frequency and latest check-in', () => {
    const stats = computeAttendanceStats(
      [
        {
          id: 'c1',
          userId: 'u1',
          memberName: 'Uye',
          qrCode: 'AKIN:MEMBER:u1',
          checkInDate: '2026-05-18',
          checkInTime: '18:30',
          entryMethod: 'QR Okuma',
          membershipStatus: 'aktif',
        },
        {
          id: 'c2',
          userId: 'u1',
          memberName: 'Uye',
          qrCode: 'AKIN:MEMBER:u1',
          checkInDate: '2026-05-20',
          checkInTime: '09:15',
          entryMethod: 'QR Okuma',
          membershipStatus: 'aktif',
        },
        {
          id: 'c3',
          userId: 'u1',
          memberName: 'Uye',
          qrCode: 'AKIN:MEMBER:u1',
          checkInDate: '2026-04-02',
          checkInTime: '10:00',
          entryMethod: 'QR Okuma',
          membershipStatus: 'aktif',
        },
      ],
      '2026-05-21'
    );

    expect(stats.totalCheckIns).toBe(3);
    expect(stats.thisMonthCheckIns).toBe(2);
    expect(stats.last30DaysCount).toBe(2);
    expect(stats.weeklyFrequency).toBe(0.5);
    expect(stats.lastCheckIn?.id).toBe('c2');
  });
});

describe('exploreHelpers', () => {
  it('formatPrivacyAuthorName masks email domains and surnames cleanly', () => {
    expect(formatPrivacyAuthorName(undefined)).toBe('Üye');
    expect(formatPrivacyAuthorName('ayse.kaya@example.com')).toBe('Ayse K.');
    expect(formatPrivacyAuthorName('Mehmet Yılmaz')).toBe('Mehmet Y.');
    expect(formatPrivacyAuthorName('akinozsoy33@gmail.com')).toBe('Akinozsoy');
  });

  it('matchesDurationFilter filters short, medium and long routines', () => {
    expect(matchesDurationFilter(25, 'short')).toBe(true);
    expect(matchesDurationFilter(35, 'short')).toBe(false);
    expect(matchesDurationFilter(45, 'medium')).toBe(true);
    expect(matchesDurationFilter(75, 'long')).toBe(true);
    expect(matchesDurationFilter(15, 'Tümü')).toBe(true);
  });

  it('inferRoutineGoal prioritizes explicit goal and falls back to title/category heuristics', () => {
    const base: ExploreRoutineDoc = {
      id: 'r1',
      userId: 'u1',
      authorName: 'Ali V.',
      title: 'Test',
      durationMin: 30,
      targetDays: 3,
      category: 'Kuvvet',
      equipments: ['A', 'B'],
      steps: ['Adım 1', 'Adım 2'],
      status: 'yayında',
    };

    expect(inferRoutineGoal({ ...base, goal: 'form-koruma' })).toBe('form-koruma');
    expect(inferRoutineGoal({ ...base, category: 'Kardiyo', title: 'HIIT Yağ Yakımı' })).toBe(
      'kilo-verme'
    );
    expect(inferRoutineGoal({ ...base, title: 'Spora İlk Adım Adaptasyon' })).toBe(
      'baslangic'
    );
    expect(inferRoutineGoal({ ...base, category: 'Esneklik', title: 'Sabah Esneme' })).toBe(
      'form-koruma'
    );
  });
});
