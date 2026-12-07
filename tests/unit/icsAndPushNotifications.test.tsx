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
  AppointmentDoc,
  GroupClassDoc,
  TrainingAppointmentDoc,
} from '../../src/types/fitness';
import {
  buildGroupClassIcs,
  buildGroupClassesScheduleIcs,
  buildGymAppointmentIcs,
  buildTrainingAppointmentIcs,
  escapeIcsText,
  resolveNextGroupClassOccurrence,
  zonedDateTimeToUtc,
} from '../../src/utils/icsCalendar';
import { evaluateUpcomingReminderCandidates } from '../../src/hooks/useUpcomingReminderScheduler';
import NotificationBell from '../../src/components/NotificationBell';
import AppointmentsSection from '../../src/components/profile/AppointmentsSection';

describe('Web Push & .ics Takvim Entegrasyonu', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('zonedDateTimeToUtc ve escapeIcsText TRT saatini UTC ye dönüştürür ve özel karakterleri kaçırır', () => {
    const utc = zonedDateTimeToUtc('2026-12-03', '19:00', 'Europe/Istanbul');
    expect(utc).not.toBeNull();
    expect(utc!.toISOString()).toBe('2026-12-03T16:00:00.000Z');

    expect(escapeIcsText('Stüdyo A; Kat 2, Salon\\Ana')).toBe(
      'Stüdyo A\\; Kat 2\\, Salon\\\\Ana'
    );
  });

  it('buildGroupClassIcs ve buildGroupClassesScheduleIcs RFC 5545 CRLF, RRULE ve 1 saat kala VALARM içerir', () => {
    const sampleClass: GroupClassDoc = {
      id: 'cls_hiit_1',
      classId: 'cls_hiit_1',
      title: 'HIIT & Fonksiyonel Metcon',
      category: 'HIIT',
      instructorName: 'Caner Yılmaz',
      dayOfWeek: 'Çarşamba',
      classDate: '2026-12-09',
      startTime: '19:00',
      durationMin: 45,
      studioRoom: 'Fonksiyonel Alan',
      level: 'Orta',
      capacity: 16,
      enrolledCount: 5,
      isActive: true,
      description: 'Yüksek tempolu istasyon çalışması',
    };

    const now = new Date('2026-12-03T10:00:00Z');
    const ics = buildGroupClassIcs(sampleClass, now);
    expect(ics).not.toBeNull();
    expect(ics!).toContain('\r\n');
    expect(ics!).toContain('BEGIN:VCALENDAR');
    expect(ics!).toContain('DTSTART:20261209T160000Z');
    expect(ics!).toContain('DTEND:20261209T164500Z');
    expect(ics!).toContain('RRULE:FREQ=WEEKLY;BYDAY=WE');
    expect(ics!).toContain('BEGIN:VALARM');
    expect(ics!).toContain('TRIGGER:-PT60M');
    expect(ics!).toContain('END:VCALENDAR');

    // Geçmiş tarihli ders haftalık sıradaki eşleşen güne yuvarlanır
    const staleClass: GroupClassDoc = {
      ...sampleClass,
      classDate: '2026-01-07',
    };
    const nextOcc = resolveNextGroupClassOccurrence(
      staleClass,
      new Date('2026-12-03T10:00:00Z')
    );
    expect(nextOcc).not.toBeNull();
    expect(nextOcc!.dateStr > '2026-12-03').toBe(true);
    expect(nextOcc!.byDay).toBe('WE');

    const bundle = buildGroupClassesScheduleIcs([sampleClass, staleClass], 'Derslerim', now);
    expect(bundle).not.toBeNull();
    expect(bundle!.match(/BEGIN:VEVENT/g)?.length).toBe(2);
  });

  it('buildGymAppointmentIcs ve buildTrainingAppointmentIcs onaylı randevular için geçerli .ics üretir', () => {
    const tourApt: AppointmentDoc = {
      id: 'apt_1',
      userId: 'u_1',
      fullName: 'Deniz Demir',
      email: 'deniz@example.com',
      phone: '05551112233',
      goal: 'kas-gelistirme',
      level: 'Orta',
      preferredTime: '10 Ara · 14:00 (TRT)',
      appointmentDate: '2026-12-10',
      appointmentSlot: '14:00',
      timezone: 'Europe/Istanbul',
      status: 'yayında',
    };

    const tourIcs = buildGymAppointmentIcs(tourApt);
    expect(tourIcs).not.toBeNull();
    expect(tourIcs!).toContain('DTSTART:20261210T110000Z');
    expect(tourIcs!).toContain('DTEND:20261210T113000Z');
    expect(tourIcs!).toContain('TRIGGER:-PT60M');

    const ptApt: TrainingAppointmentDoc = {
      id: 'pt_1',
      memberId: 'u_1',
      memberName: 'Deniz Demir',
      trainerId: 'tr_1',
      trainerName: 'Caner Yılmaz',
      appointmentDate: '2026-12-11',
      appointmentTime: '18:00',
      timezone: 'Europe/Istanbul',
      durationMin: 60,
      focusArea: 'Kuvvet & Hipertrofi',
      status: 'onaylandı',
      requestedBy: 'uye',
    };

    const ptIcs = buildTrainingAppointmentIcs(ptApt);
    expect(ptIcs).not.toBeNull();
    expect(ptIcs!).toContain('DTSTART:20261211T150000Z');
    expect(ptIcs!).toContain('DTEND:20261211T160000Z');
    expect(ptIcs!).toContain('SUMMARY:1:1 Antrenman: Kuvvet & Hipertrofi');
  });

  it('evaluateUpcomingReminderCandidates yalnızca 60 dk içinde başlayacak onaylı randevu ve kayıtlı dersleri seçer', () => {
    const nowMs = zonedDateTimeToUtc('2026-12-03', '17:15', 'Europe/Istanbul')!.getTime();

    const gymAppointments: AppointmentDoc[] = [
      {
        id: 'apt_due',
        userId: 'u1',
        fullName: 'Ali',
        email: 'ali@example.com',
        phone: '05550001122',
        goal: 'baslangic',
        level: 'Başlangıç',
        preferredTime: '18:00',
        appointmentDate: '2026-12-03',
        appointmentSlot: '18:00', // 45 dk sonra -> tetiklenmeli
        status: 'yayında',
      },
      {
        id: 'apt_pending',
        userId: 'u1',
        fullName: 'Ali',
        email: 'ali@example.com',
        phone: '05550001122',
        goal: 'baslangic',
        level: 'Başlangıç',
        preferredTime: '17:45',
        appointmentDate: '2026-12-03',
        appointmentSlot: '17:45', // onay bekliyor -> tetiklenmemeli
        status: 'onay bekliyor',
      },
      {
        id: 'apt_far',
        userId: 'u1',
        fullName: 'Ali',
        email: 'ali@example.com',
        phone: '05550001122',
        goal: 'baslangic',
        level: 'Başlangıç',
        preferredTime: '20:00',
        appointmentDate: '2026-12-03',
        appointmentSlot: '20:00', // 165 dk sonra -> tetiklenmemeli
        status: 'yayında',
      },
    ];

    const trainingAppointments: TrainingAppointmentDoc[] = [
      {
        id: 'pt_due',
        memberId: 'u1',
        memberName: 'Ali',
        trainerId: 't1',
        trainerName: 'Emre Demir',
        appointmentDate: '2026-12-03',
        appointmentTime: '18:10', // 55 dk sonra -> tetiklenmeli
        timezone: 'Europe/Istanbul',
        durationMin: 60,
        focusArea: 'Üst Vücut',
        status: 'onaylandı',
        requestedBy: 'antrenor',
      },
    ];

    const groupClasses: GroupClassDoc[] = [
      {
        id: 'cls_enrolled_due',
        classId: 'cls_enrolled_due',
        title: 'Spinning Express',
        category: 'Spinning',
        instructorName: 'Selin Kaya',
        dayOfWeek: 'Perşembe',
        classDate: '2026-12-03',
        startTime: '18:00', // 45 dk sonra -> kayıtlı olduğu için tetiklenmeli
        durationMin: 45,
        studioRoom: 'Spinning Salonu',
        level: 'Orta',
        capacity: 15,
        enrolledCount: 8,
        isActive: true,
      },
      {
        id: 'cls_not_enrolled',
        classId: 'cls_not_enrolled',
        title: 'Pilates Akşam',
        category: 'Pilates',
        instructorName: 'Selin Kaya',
        dayOfWeek: 'Perşembe',
        classDate: '2026-12-03',
        startTime: '17:45', // kayıtlı değil -> tetiklenmemeli
        durationMin: 45,
        studioRoom: 'Stüdyo A',
        level: 'Başlangıç',
        capacity: 15,
        enrolledCount: 8,
        isActive: true,
      },
    ];

    const results = evaluateUpcomingReminderCandidates({
      uid: 'u1',
      nowMs,
      minutesBefore: 60,
      preferences: {
        enabled: true,
        approvedAppointments: true,
        upcomingClasses: true,
        minutesBefore: 60,
      },
      gymAppointments,
      trainingAppointments,
      groupClasses,
      enrolledClassIds: new Set(['cls_enrolled_due']),
    });

    expect(results.map((r) => r.kind)).toEqual([
      'gym_tour',
      'group_class',
      'pt_session',
    ]);
    expect(results[0].minutesRemaining).toBe(45);
    expect(results[2].minutesRemaining).toBe(55);
  });

  it('NotificationBell içinde Push bildirim açma düğmesi çalışır ve tercihleri gösterir', async () => {
    const enableFn = vi.fn().mockResolvedValue({ ok: true, permission: 'granted' });
    const disableFn = vi.fn().mockResolvedValue(undefined);
    const updatePrefsFn = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <NotificationBell
        notifications={[]}
        unreadCount={0}
        loading={false}
        busyId={null}
        onMarkAsRead={vi.fn()}
        onMarkAllAsRead={vi.fn()}
        onDelete={vi.fn()}
        onNavigateView={vi.fn()}
        pushData={{
          isSupported: true,
          permission: 'default',
          preferences: {
            enabled: false,
            approvedAppointments: true,
            upcomingClasses: true,
            minutesBefore: 60,
          },
          isPushActive: false,
          subscribing: false,
          enablePushNotifications: enableFn,
          disablePushNotifications: disableFn,
          updatePreferences: updatePrefsFn,
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Bildirimler/i }));
    const enableBtn = screen.getByRole('button', { name: 'Bildirimleri Aç' });
    fireEvent.click(enableBtn);
    await waitFor(() => expect(enableFn).toHaveBeenCalledTimes(1));

    rerender(
      <NotificationBell
        notifications={[]}
        unreadCount={0}
        loading={false}
        busyId={null}
        onMarkAsRead={vi.fn()}
        onMarkAllAsRead={vi.fn()}
        onDelete={vi.fn()}
        onNavigateView={vi.fn()}
        pushData={{
          isSupported: true,
          permission: 'granted',
          preferences: {
            enabled: true,
            approvedAppointments: true,
            upcomingClasses: true,
            minutesBefore: 60,
          },
          isPushActive: true,
          subscribing: false,
          enablePushNotifications: enableFn,
          disablePushNotifications: disableFn,
          updatePreferences: updatePrefsFn,
        }}
      />
    );

    expect(screen.getByText('Randevu onayı & 1 saat kala')).toBeInTheDocument();
    expect(screen.getByText('Kayıtlı derslere 1 saat kala')).toBeInTheDocument();
  });

  it('AppointmentsSection yalnızca onaylı randevuda Takvime Ekle (.ics) düğmesini gösterir ve indirir', () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-ics');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(
      <AppointmentsSection
        appointments={[
          {
            id: 'apt_ok',
            userId: 'u1',
            fullName: 'Ayşe Yılmaz',
            email: 'ayse@example.com',
            phone: '05551112233',
            goal: 'form-koruma',
            level: 'Orta',
            preferredTime: '12 Ara · 15:00 (TRT)',
            appointmentDate: '2026-12-12',
            appointmentSlot: '15:00',
            timezone: 'Europe/Istanbul',
            status: 'yayında',
          },
          {
            id: 'apt_wait',
            userId: 'u1',
            fullName: 'Ayşe Yılmaz',
            email: 'ayse@example.com',
            phone: '05551112233',
            goal: 'baslangic',
            level: 'Başlangıç',
            preferredTime: '13 Ara · 16:00 (TRT)',
            appointmentDate: '2026-12-13',
            appointmentSlot: '16:00',
            timezone: 'Europe/Istanbul',
            status: 'onay bekliyor',
          },
        ]}
        loading={false}
        onGoHome={vi.fn()}
        onCancelAppointment={vi.fn()}
      />
    );

    const calButtons = screen.getAllByRole('button', { name: 'Takvime Ekle (.ics)' });
    expect(calButtons).toHaveLength(1);

    fireEvent.click(calButtons[0]);
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
  });
});
