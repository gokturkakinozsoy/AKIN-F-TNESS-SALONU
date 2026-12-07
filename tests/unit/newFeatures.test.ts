import { describe, expect, it } from 'vitest';
import {
  buildSlotId,
  formatAppointmentDisplayLabel,
  formatSlotTimeInTimezone,
} from '../../src/services/appointmentCalendarService';
import {
  computeAttendanceStreakAndGrid,
  computeDuesSummary,
  getEffectivePaymentStatus,
} from '../../src/utils/membershipHelpers';
import { getOccupancyStatusMeta } from '../../src/services/gymClassService';
import { AppointmentNotificationSchema } from '../../shared/schemas/workoutSchemas';
import type { GymCheckInDoc } from '../../src/types/fitness';

describe('Appointment Calendar & Timezone Helpers', () => {
  it('formatSlotTimeInTimezone converts salon TRT (UTC+3) times accurately across supported timezones', () => {
    expect(formatSlotTimeInTimezone('18:30', 'Europe/Istanbul')).toBe('18:30');
    expect(formatSlotTimeInTimezone('18:30', 'Europe/Berlin')).toBe('16:30');
    expect(formatSlotTimeInTimezone('18:30', 'Europe/London')).toBe('15:30');
    expect(formatSlotTimeInTimezone('01:00', 'UTC')).toBe('22:00');
  });

  it('buildSlotId builds deterministic IDs for tour and sanitized PT slots', () => {
    expect(
      buildSlotId({ slotType: 'tour', date: '2026-06-10', time: '14:00' })
    ).toBe('tour_2026-06-10_1400');

    expect(
      buildSlotId({
        slotType: 'pt',
        date: '2026-06-10',
        time: '19:30',
        trainerId: 'coach_42',
      })
    ).toBe('pt_coach_42_2026-06-10_1930');
  });

  it('formatAppointmentDisplayLabel shows both TRT and visitor local timezone when non-Istanbul', () => {
    const label = formatAppointmentDisplayLabel(
      '2026-06-10',
      '18:00',
      'Europe/London'
    );
    expect(label).toContain('18:00 TRT');
    expect(label).toContain('15:00 GMT');
  });
});

describe('Attendance Streak & 14-Day Grid Helpers', () => {
  const makeCheckIn = (
    id: string,
    checkInDate: string,
    checkInTime = '18:00',
    checkOutTime?: string
  ): GymCheckInDoc => ({
    id,
    userId: 'member_1',
    memberName: 'Deniz K.',
    qrCode: 'AKIN:MEMBER:member_1',
    checkInDate,
    checkInTime,
    checkOutTime,
    entryMethod: 'QR Okuma',
    membershipStatus: 'aktif',
  });

  it('computeAttendanceStreakAndGrid produces 14 cells and tracks active days and weekly streaks', () => {
    const todayStr = '2026-06-21'; // Sunday (W25)
    const checkIns: GymCheckInDoc[] = [
      makeCheckIn('c1', '2026-06-20'), // W25
      makeCheckIn('c2', '2026-06-18'), // W25
      makeCheckIn('c3', '2026-06-11'), // W24
      makeCheckIn('c4', '2026-06-03'), // W23
    ];

    const streak = computeAttendanceStreakAndGrid(checkIns, todayStr);
    expect(streak.last14Days).toHaveLength(14);
    expect(streak.last14Days[0].date).toBe('2026-06-08');
    expect(streak.last14Days[13].date).toBe('2026-06-21');
    expect(streak.activeDaysLast14).toBe(3);
    expect(streak.currentWeeklyStreak).toBe(3);
    expect(streak.bestWeeklyStreak).toBe(3);
  });
});

describe('Aidat & Dues Helpers', () => {
  it('getEffectivePaymentStatus upgrades overdue pending dues to gecikmiş automatically', () => {
    expect(
      getEffectivePaymentStatus(
        { status: 'ödendi', dueDate: '2026-05-01' },
        '2026-06-10'
      )
    ).toBe('ödendi');

    expect(
      getEffectivePaymentStatus(
        { status: 'beklemede', dueDate: '2026-06-01' },
        '2026-06-10'
      )
    ).toBe('gecikmiş');

    expect(
      getEffectivePaymentStatus(
        { status: 'beklemede', dueDate: '2026-06-15' },
        '2026-06-10'
      )
    ).toBe('beklemede');
  });

  it('computeDuesSummary calculates paid, pending, overdue totals and earliest nextDueDate', () => {
    const summary = computeDuesSummary(
      [
        { status: 'ödendi', amountTry: 1500, dueDate: '2026-05-01' },
        { status: 'beklemede', amountTry: 900, dueDate: '2026-06-25' },
        { status: 'beklemede', amountTry: 1200, dueDate: '2026-06-05' },
      ],
      '2026-06-10'
    );

    expect(summary.paidCount).toBe(1);
    expect(summary.paidTotalTry).toBe(1500);
    expect(summary.pendingCount).toBe(1);
    expect(summary.pendingTotalTry).toBe(900);
    expect(summary.overdueCount).toBe(1);
    expect(summary.overdueTotalTry).toBe(1200);
    expect(summary.nextDueDate).toBe('2026-06-05');
  });
});

describe('Live Occupancy & Appointment Notification Schema', () => {
  it('getOccupancyStatusMeta classifies Sakin, Orta Yoğunluk, and Yoğun states accurately', () => {
    expect(getOccupancyStatusMeta(12, 80)).toMatchObject({
      pct: 15,
      label: 'Sakin',
    });
    expect(getOccupancyStatusMeta(48, 80)).toMatchObject({
      pct: 60,
      label: 'Orta Yoğunluk',
    });
    expect(getOccupancyStatusMeta(72, 80)).toMatchObject({
      pct: 90,
      label: 'Yoğun',
    });
    expect(getOccupancyStatusMeta(100, 80).pct).toBe(100);
  });

  it('AppointmentNotificationSchema validates and sanitizes notification payloads', () => {
    const parsed = AppointmentNotificationSchema.parse({
      recipientName: '  Ahmet <script>Yılmaz  ',
      recipientEmail: 'ahmet@example.com',
      recipientPhone: '+905551234567',
      eventType: 'approved',
      appointmentDate: '2026-06-15',
      appointmentTime: '18:00',
      timezone: 'Europe/Istanbul',
      notes: 'Randevu onaylandı',
    });

    expect(parsed.recipientName).toBe('Ahmet script Yılmaz');
    expect(parsed.eventType).toBe('approved');

    const bad = AppointmentNotificationSchema.safeParse({
      recipientName: 'Ayşe',
      recipientEmail: 'invalid-email',
      eventType: 'approved',
    });
    expect(bad.success).toBe(false);
  });
});
