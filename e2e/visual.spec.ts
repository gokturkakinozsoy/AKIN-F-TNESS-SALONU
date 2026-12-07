import { expect, test, type Page } from '@playwright/test';

async function waitForVisualStability(page: Page) {
  await page.addStyleTag({
    content:
      '[data-sonner-toaster], section[aria-label*="Notifications"] { display: none !important; }',
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const images = Array.from(document.images);
    await Promise.all(
      images.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        });
      })
    );
  });
}

test.describe('Görsel Regresyon Testleri', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('i18nextLng', 'tr');
    });
  });

  test('ana sayfa hero ve ekipman rehberi masaüstü görünümü', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: /Akın Fitness Salonu ile Spora Güçlü Bir Başlangıç Yap/i,
      })
    ).toBeVisible();
    await waitForVisualStability(page);

    await expect(page).toHaveScreenshot('landing-hero-desktop.png');

    const guideSection = page.locator('#alet-rehberi');
    await guideSection.scrollIntoViewIfNeeded();
    await expect(
      guideSection.getByRole('heading', {
        name: /Spor Aletlerini Video ve Doğru Formla Öğren/i,
      })
    ).toBeVisible();
    const pauseBtn = guideSection.getByRole('button', { name: 'Duraklat' });
    if (await pauseBtn.isVisible().catch(() => false)) {
      await pauseBtn.click();
    }
    const replayBtn = guideSection.getByRole('button', {
      name: 'Baştan oynat',
    });
    if (await replayBtn.isVisible().catch(() => false)) {
      await replayBtn.click();
    }
    const afterPauseBtn = guideSection.getByRole('button', {
      name: 'Duraklat',
    });
    if (await afterPauseBtn.isVisible().catch(() => false)) {
      await afterPauseBtn.click();
    }
    await waitForVisualStability(page);

    await expect(guideSection).toHaveScreenshot('equipment-guide-desktop.png', {
      mask: [guideSection.locator('canvas')],
    });
  });

  test('giriş ve kayıt sayfaları masaüstü görünümü', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/giris');
    await expect(
      page.getByRole('heading', { name: 'Giriş yap' })
    ).toBeVisible();
    await waitForVisualStability(page);
    await expect(page).toHaveScreenshot('login-page-desktop.png');

    await page.goto('/kayit');
    await expect(
      page.getByRole('heading', { name: 'Kayıt ol' })
    ).toBeVisible();
    await waitForVisualStability(page);
    await expect(page).toHaveScreenshot('register-page-desktop.png');
  });

  test('keşfet ve ders programı sayfaları masaüstü görünümü', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/ders-programi');
    await expect(
      page.getByRole('heading', { name: /Salon Doluluğu & Grup Dersleri/i })
    ).toBeVisible();
    await page
      .getByText(/Dersler yükleniyor/i)
      .waitFor({ state: 'hidden', timeout: 8000 })
      .catch(() => {});
    await waitForVisualStability(page);
    await expect(page).toHaveScreenshot('classes-page-desktop.png');

    await page.goto('/kesfet');
    await expect(
      page.getByRole('heading', { name: 'Keşfet' })
    ).toBeVisible();
    await page
      .getByText(/Yayındaki antrenman programları yükleniyor/i)
      .waitFor({ state: 'hidden', timeout: 8000 })
      .catch(() => {});
    await waitForVisualStability(page);
    await expect(page).toHaveScreenshot('explore-page-desktop.png');
  });

  test('ana sayfa mobil görünümü (390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: /Akın Fitness Salonu ile Spora Güçlü Bir Başlangıç Yap/i,
      })
    ).toBeVisible();
    await waitForVisualStability(page);

    await expect(page).toHaveScreenshot('landing-hero-mobile.png');
  });
});
