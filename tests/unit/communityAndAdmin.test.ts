import { describe, expect, it } from 'vitest';
import {
  computeAverageRating,
  buildWeeklyCommunityLeaderboard,
} from '../../src/utils/exploreHelpers';
import { buildAdminOverviewAnalytics } from '../../src/utils/adminAnalytics';
import {
  getCsvTemplateContent,
  parseCsvText,
  validateAndParseCsvImport,
} from '../../src/utils/csvImport';
import { buildAdminAuditPayload } from '../../src/services/adminAuditService';

describe('Topluluk yardımcıları (puanlama ve haftalık liderlik tablosu)', () => {
  it('ortalama puanı doğru hesaplar ve puanı olmayan rutinler için 0 döndürür', () => {
    expect(computeAverageRating(22, 5)).toEqual({ average: 4.4, count: 5 });
    expect(computeAverageRating(0, 0)).toEqual({ average: 0, count: 0 });
    expect(computeAverageRating()).toEqual({ average: 0, count: 0 });
  });

  it('haftalık liderlik tablosunu takipçi/puan/beğeni verileriyle birleştirip sıralar', () => {
    const entries = buildWeeklyCommunityLeaderboard({
      statsDocs: [
        {
          id: 'u1',
          userId: 'u1',
          displayName: 'Ahmet',
          followersCount: 14,
          weeklyScore: 220,
          weeklySessions: 4,
          publishedRoutinesCount: 2,
          totalLikes: 30,
          isPublic: true,
        },
        {
          id: 'u2',
          userId: 'u2',
          displayName: 'Zeynep',
          followersCount: 9,
          weeklyScore: 310,
          weeklySessions: 5,
          publishedRoutinesCount: 3,
          totalLikes: 55,
          isPublic: true,
        },
      ],
      publishedRoutines: [
        {
          id: 'r1',
          userId: 'u3',
          authorName: 'Mehmet',
          title: 'Full Body',
          durationMin: 45,
          targetDays: 3,
          category: 'Kuvvet',
          equipments: ['Dambıl', 'Benc'],
          steps: ['Isınma', 'Squat'],
          status: 'yayında',
          likesCount: 12,
        },
      ],
    });

    expect(entries).toHaveLength(3);
    expect(entries[0].userId).toBe('u2');
    expect(entries[0].weeklyScore).toBe(310);
    expect(entries[1].userId).toBe('u1');
    expect(entries[2].userId).toBe('u3');
    // 1 routine * 20 + 12 likes * 5 + 0 = 80
    expect(entries[2].weeklyScore).toBe(80);
  });
});

describe('Yönetici pano özeti ve günlük yeni kayıt metriği', () => {
  it('bugün tarihli yeni üye kayıtlarını doğru sayar', () => {
    const todayTs = Math.floor(new Date('2026-11-28T10:00:00+03:00').getTime() / 1000);
    const yesterdayTs = Math.floor(
      new Date('2026-11-27T10:00:00+03:00').getTime() / 1000
    );

    const analytics = buildAdminOverviewAnalytics({
      registeredUsers: [
        {
          userId: 'u1',
          displayName: 'Yeni Üye 1',
          rol: 'kullanici',
          createdAtSeconds: todayTs,
        },
        {
          userId: 'u2',
          displayName: 'Yeni Üye 2',
          rol: 'kullanici',
          updatedAtSeconds: todayTs,
        },
        {
          userId: 'u3',
          displayName: 'Dünkü Üye',
          rol: 'kullanici',
          createdAtSeconds: yesterdayTs,
        },
      ],
      memberships: [],
      payments: [],
      checkIns: [],
      sharedRoutines: [],
      trainerPrograms: [],
      workoutLogs: [],
      favoriteEquipments: [],
      todayDateStr: '2026-11-28',
    });

    expect(analytics.registrationStats.newTodayUsers).toBe(2);
  });
});

describe('CSV ayrıştırma, formül enjeksiyon koruması ve Zod şema doğrulama', () => {
  it('BOM temizler, noktalı virgül ayırıcısını tanır ve CSV enjeksiyon önekini temizler', () => {
    const raw = `\uFEFFtitle;notes\r\n"Sabah Pilates";'=SUM(A1:A2)`;
    const parsed = parseCsvText(raw);
    expect(parsed.headers).toEqual(['title', 'notes']);
    expect(parsed.rows[0][0]).toBe('Sabah Pilates');
    expect(parsed.rows[0][1]).toBe('=SUM(A1:A2)');
  });

  it('yerleşik grup dersi, program ve paket CSV şablonlarını hatasız doğrular', () => {
    for (const target of [
      'groupClasses',
      'sharedRoutines',
      'membershipPackages',
    ] as const) {
      const tpl = getCsvTemplateContent(target);
      const res = validateAndParseCsvImport(target, tpl.content);
      expect(res.errors).toEqual([]);
      expect(res.validRows.length).toBe(2);
    }
  });

  it('geçersiz satırlar için satır bazlı Zod doğrulama hatası döner', () => {
    const csv = [
      'packageId;name;durationMonths;priceTry;description;features;isActive',
      'invalid_id;Test;5;-10;Açıklama;;Evet',
    ].join('\n');
    const res = validateAndParseCsvImport('membershipPackages', csv);
    expect(res.validRows).toHaveLength(0);
    expect(res.errors.length).toBe(1);
    expect(res.errors[0].rowNumber).toBe(2);
  });
});

describe('Yönetici denetim kaydı (audit log) yük hazırlama', () => {
  it('metin sınırlarını uygular ve toplu işlem sayısını güvenli aralıkta tutar', () => {
    const payload = buildAdminAuditPayload({
      actorId: 'admin_1',
      actorName: 'Akın Yönetici',
      actionType: 'bulk_routine_approve',
      targetType: 'routine',
      targetId: 'batch_4',
      targetTitle: '4 Antrenman Programı',
      summary: 'X',
      itemCount: 4.4,
    });

    expect(payload.summary.length).toBeGreaterThanOrEqual(2);
    expect(payload.itemCount).toBe(4);
    expect(payload.actorName).toBe('Akın Yönetici');
  });
});
