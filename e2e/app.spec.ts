import { expect, test } from '@playwright/test';
import { signInThroughUi } from './helpers/mockFirebaseAuth';

test.describe('Akın Fitness Salonu E2E Akışları', () => {
  test('ana sayfa yüklenir, URL rotaları çalışır ve geri/ileri gezintisi desteklenir', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByText('AKIN FİTNESS SALONU').first()
    ).toBeVisible();

    await page.goto('/kesfet');
    await expect(page).toHaveURL(/\/kesfet$/);

    await page.goto('/kvkk');
    await expect(
      page.getByRole('heading', {
        name: 'KVKK Aydınlatma Metni ve Veri Hakları',
      })
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/kesfet$/);

    await page.goto('/bilinmeyen-bir-sayfa');
    await expect(page).toHaveURL(/\/$/);
  });

  test('kayıt formu react-hook-form + zod doğrulamalarını gösterir', async ({
    page,
  }) => {
    await page.goto('/kayit');
    await expect(page.getByRole('heading', { name: 'Kayıt ol' })).toBeVisible();

    await page.getByRole('button', { name: 'Kayıt ol' }).click();

    await expect(
      page.getByText('Ad soyad en az 2 karakter olmalıdır.')
    ).toBeVisible();
    await expect(page.getByText('E-posta zorunludur.')).toBeVisible();
    await expect(
      page.getByText('Şifre en az 8 karakter olmalıdır.')
    ).toBeVisible();
    await expect(
      page.getByText(
        'Devam etmek için aydınlatma metni onay kutusunu işaretleyin.'
      )
    ).toBeVisible();
  });

  test('ön kayıt formu telefon ve KVKK doğrulamasını uygular', async ({
    page,
  }) => {
    await page.goto('/on-kayit');
    const fullNameInput = page.getByLabel(/Adınız ve Soyadınız/i);
    await expect(fullNameInput).toBeVisible();

    await fullNameInput.fill('Test Kullanıcı');
    await page.getByLabel(/Telefon Numaranız/i).fill('0532');
    await page
      .getByRole('button', { name: /Ön Kayıt Oluştur ve Tanıtım Randevusu Al/i })
      .click();

    await expect(
      page.getByText(
        'Lütfen en az 10 haneli geçerli bir telefon numarası girin.'
      )
    ).toBeVisible();
    await expect(
      page.getByText(
        'Başvuruyu göndermek için KVKK aydınlatma metnini onaylayın.'
      )
    ).toBeVisible();
  });

  test('AI Antrenman Planı modalı açılır ve API uçları yetkisiz erişimi 401 ile reddeder', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    const aiTrigger = page
      .getByRole('button', { name: /Akıllı Plan|Yapay Zekâ/i })
      .first();
    await aiTrigger.click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Akıllı Antrenman Planı Asistanı' })
    ).toBeVisible();

    const unauthRoutineRes = await request.post('/api/ai/generate-routine', {
      data: {
        goal: 'baslangic',
        level: 'Başlangıç',
        durationMin: 30,
        targetDays: 3,
        focusArea: 'Tüm Vücut',
      },
    });
    expect(unauthRoutineRes.status()).toBe(401);

    const unauthUsageRes = await request.get('/api/ai/usage-status');
    expect(unauthUsageRes.status()).toBe(401);
  });

  test('geliştirme önizlemesinde eski SW temizlenir ve sayfa hatasız açılır', async ({
    page,
    request,
  }) => {
    const swRes = await request.get('/dev-sw.js');
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()['cache-control']).toContain('no-store');
    expect(await swRes.text()).toContain('unregister');

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(
      page.getByText('AKIN FİTNESS SALONU').first()
    ).toBeVisible();

    const regCount = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return 0;
      return (await navigator.serviceWorker.getRegistrations()).length;
    });
    expect(regCount).toBe(0);
    expect(pageErrors).toEqual([]);
  });

  test('kurucu sahip e-postası doğrulandığında yönetici rolü alır, doğrulanmadığında onay uyarısı görür', async ({
    page,
  }) => {
    await signInThroughUi(page, {
      uid: 'owner_unverified_e2e',
      email: 'akinozsoy33@gmail.com',
      displayName: 'Akın Özsoy',
      emailVerified: false,
    });

    await expect(
      page.getByText(
        'Yönetici Yetkisini Etkinleştirmek İçin E-posta Doğrulaması Gerekiyor'
      )
    ).toBeVisible();

    await page.goto('/yonetim');
    await expect(page).toHaveURL(/\/$/);
  });

  test('doğrulanmış kurucu sahip Yönetici Paneline erişebilir', async ({
    page,
  }) => {
    await signInThroughUi(page, {
      uid: 'owner_verified_e2e',
      email: 'akinozsoy33@gmail.com',
      displayName: 'Akın Özsoy',
      emailVerified: true,
    });

    await expect(
      page.getByText(
        'Yönetici Yetkisini Etkinleştirmek İçin E-posta Doğrulaması Gerekiyor'
      )
    ).toHaveCount(0);

    await page.goto('/yonetim');
    await expect(page).toHaveURL(/\/yonetim$/);
    await expect(
      page.getByRole('heading', { name: /Yönetici|Panel/i }).first()
    ).toBeVisible();
  });
});
