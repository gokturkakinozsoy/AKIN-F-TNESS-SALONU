import { expect, test } from '@playwright/test';
import {
  installFirebaseAuthMocks,
  signInThroughUi,
} from './helpers/mockFirebaseAuth';

test.describe('Kritik Kullanıcı Akışları E2E', () => {
  test('giriş akışı: korumalı rota yönlendirmesi, doğrulama, hatalı şifre ve başarılı oturum açma', async ({
    page,
  }) => {
    // 1. Korumalı rotaya yetkisiz erişim /giris sayfasına yönlendirir
    await page.goto('/antrenmanlarim');
    await expect(page).toHaveURL(/\/giris$/);
    await expect(
      page.getByRole('heading', { name: 'Giriş yap' })
    ).toBeVisible();

    // 2. Boş form gönderiminde Zod doğrulama hataları görünür
    await page.getByRole('button', { name: 'Giriş yap' }).click();
    await expect(
      page.getByText('Lütfen e-posta adresinizi girin.')
    ).toBeVisible();
    await expect(page.getByText('Lütfen şifrenizi girin.')).toBeVisible();

    // 3. Şifre göster/gizle düğmesi input tipini değiştirir
    const passwordInput = page.locator('#login-password');
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Şifreyi göster' }).click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Şifreyi gizle' }).click();
    await expect(passwordInput).toHaveAttribute('type', 'password');

    // 4. Hatalı kimlik bilgisi sunucu hatasını Türkçe gösterir
    await installFirebaseAuthMocks(page, { failSignIn: true });
    await page.locator('#login-email').fill('hatali@akinfitness.test');
    await passwordInput.fill('YanlisSifre1!');
    await page.getByRole('button', { name: 'Giriş yap' }).click();
    await expect(
      page.getByText('E-posta veya şifre hatalı. Lütfen bilgilerinizi kontrol edin.')
    ).toBeVisible();

    // 5. Geçerli kimlik bilgisi ile oturum açılır ve kullanıcı menüsü görünür
    await page.unroute('**/identitytoolkit.googleapis.com/**');
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });
  });

  test('ekipman rehberi akışı: hedef filtreleme, istasyon seçimi, sekmeler ve tam video rehberi modalı', async ({
    page,
  }) => {
    await page.goto('/');
    const guideSection = page.locator('#alet-rehberi');
    await guideSection.scrollIntoViewIfNeeded();

    // Hedef kartı seçimi
    await guideSection
      .getByRole('button', { name: /Kas Gelişimi & Kuvvet/i })
      .click();

    // İstasyon seçimi
    await guideSection
      .getByRole('button', { name: /Lat Pulldown \(Sırt Çekiş Makinesi\)/i })
      .first()
      .click();
    await expect(
      guideSection.getByRole('heading', {
        name: 'Lat Pulldown (Sırt Çekiş Makinesi)',
      })
    ).toBeVisible();

    // Medya geçişi: Fotoğraf <-> Video
    await guideSection.getByRole('button', { name: 'Fotoğraf' }).click();
    await expect(
      guideSection.getByRole('button', { name: 'Videoyu Aç' })
    ).toBeVisible();
    await guideSection.getByRole('button', { name: 'Video', exact: true }).click();

    // Sağ panel sekmeleri
    await guideSection
      .getByRole('button', { name: 'Başlangıç Ayarları' })
      .click();
    await expect(
      guideSection.getByText('Başlangıç Ayarları ve Hazırlık')
    ).toBeVisible();

    await guideSection
      .getByRole('button', { name: 'Doğru / Hatalar' })
      .click();
    await expect(
      guideSection.getByText('Sık Yapılan Hatalar & Çözümü')
    ).toBeVisible();

    await guideSection
      .getByRole('button', { name: 'Seviye Önerileri' })
      .click();
    await expect(
      guideSection.getByText('Seviyene Göre Kullanım Planı')
    ).toBeVisible();

    // Tam Video Rehberi modalını aç ve seviye değiştir
    await guideSection
      .getByRole('button', { name: 'Tam Video Rehberini Aç' })
      .click();
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await expect(
      modal.getByRole('heading', {
        name: /Lat Pulldown \(Sırt Çekiş Makinesi\) — Video & Teknik Rehberi/,
      })
    ).toBeVisible();

    await modal.getByRole('button', { name: 'Orta', exact: true }).click();
    await expect(modal.getByText('Antrenör Önerisi (Orta):')).toBeVisible();

    await modal.getByRole('button', { name: 'Rehberi kapat' }).click();
    await expect(modal).toBeHidden();
  });

  test('AI plan üretimi akışı: kota görünümü, plan oluşturma, progressive overload ve satır içi düzenleme', async ({
    page,
  }) => {
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });

    await page.route('**/api/ai/usage-status', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          dailyLimit: 20,
          usedToday: 2,
          remaining: 18,
          isLimitReached: false,
        }),
      });
    });

    await page.route('**/api/ai/generate-routine', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          usage: {
            dailyLimit: 20,
            usedToday: 3,
            remaining: 17,
            isLimitReached: false,
          },
          plan: {
            title: 'E2E Üst Vücut Kuvvet Planı (Hafta 1)',
            category: 'Kuvvet',
            level: 'Orta',
            durationMin: 45,
            targetDays: 3,
            description:
              'Göğüs ve sırt odaklı dengeli istasyon akışı ile kontrollü kuvvet gelişimi.',
            equipments: [
              'Biyomekanik Chest Press Makinesi',
              'Lat Pulldown (Sırt Çekiş Makinesi)',
            ],
            exercises: [
              {
                name: 'Biyomekanik Chest Press',
                targetMuscle: 'Göğüs',
                sets: '3x10',
                howTo: 'Kürek kemiklerini sabitleyip 45 derece açıyla itin.',
                safetyTip: 'Dirsekleri tepe noktada kilitlemeyin.',
              },
              {
                name: 'Lat Pulldown',
                targetMuscle: 'Sırt',
                sets: '3x12',
                howTo: 'Barı üst göğse kontrollü çekin.',
                safetyTip: 'Gövdeyi geriye savurmayın.',
              },
            ],
            steps: [
              'Biyomekanik Chest Press: 3x10 (75 sn dinlenme)',
              'Lat Pulldown: 3x12 (75 sn dinlenme)',
            ],
            warmupTip: '5 dakika kürek ergometresi ve omuz mobilitesi.',
            cooldownTip: 'Göğüs ve sırt statik esnemesi (5 dk).',
            disclaimer: 'Genel bilgilendirme amaçlıdır.',
          },
        }),
      });
    });

    await page
      .getByRole('button', { name: /Akıllı Plan Oluştur \(AI\)/i })
      .first()
      .click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await expect(modal.getByText(/Günlük Hak:\s*18\/20/)).toBeVisible();

    // Seviye ve haftalık gün seçimi
    await modal.getByRole('button', { name: 'Orta', exact: true }).click();
    await modal.getByRole('button', { name: '4', exact: true }).click();

    // Plan üret
    await modal
      .getByRole('button', { name: /Akıllı Antrenman Planı Oluştur/i })
      .click();

    await expect(
      modal.getByRole('heading', {
        name: 'E2E Üst Vücut Kuvvet Planı (Hafta 1)',
      })
    ).toBeVisible();
    await expect(modal.getByText(/Günlük Hak:\s*17\/20/)).toBeVisible();
    await expect(
      modal.getByText('Biyomekanik Chest Press Makinesi').first()
    ).toBeVisible();

    // Progressive overload uygula -> Hafta 2 başlığı güncellenir
    await modal
      .getByRole('button', { name: /Sonraki Haftaya İlerlet/i })
      .click();
    await expect(
      modal.getByRole('heading', { name: /Hafta 2/ })
    ).toBeVisible();

    // Satır içi düzenleme formunu açıp başlığı güncelle
    await modal.getByRole('button', { name: 'Planı Düzenle' }).click();
    const editTitleInput = modal
      .locator('form input[type="text"]')
      .first();
    await editTitleInput.fill('Düzenlenmiş E2E Kuvvet Programı');
    await modal.getByRole('button', { name: 'Değişiklikleri Uygula' }).click();
    await expect(
      modal.getByRole('heading', { name: 'Düzenlenmiş E2E Kuvvet Programı' })
    ).toBeVisible();
  });

  test('antrenman kaydı akışı: çevrimdışı kuyruk desteğiyle seans ekleme ve haftalık özet güncellemesi', async ({
    page,
    context,
  }) => {
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });

    // Kullanıcı menüsünden Antrenmanlarım sayfasına git
    await page.getByRole('button', { name: /E2E Sporcu/i }).click();
    await page.getByRole('button', { name: 'Antrenmanlarım' }).click();
    await expect(page).toHaveURL(/\/antrenmanlarim$/);
    await expect(
      page.getByRole('heading', { name: 'Antrenmanlarım' })
    ).toBeVisible();

    // Çevrimdışı kuyruğa düşmesi ve yerelde anında görünmesi için ağ bağlantısını kes
    await context.setOffline(true);

    await page
      .locator('#workout-tracker-anchor')
      .getByRole('button', { name: 'Antrenman Kaydı Ekle' })
      .click();
    await page.locator('#log-title').fill('E2E Bench Press Seansı');
    await page.locator('#log-muscle').selectOption('Göğüs');
    await page.locator('#log-sets').fill('10');
    await page.locator('#log-weight').fill('82.5');
    await page.locator('#log-duration').fill('50');
    await page.locator('#log-notes').fill('Kontrollü iniş ve temiz kilit');

    await page
      .getByRole('button', { name: 'İlerleme Kaydını Kaydet' })
      .click();

    await expect(
      page.getByText('Antrenman ilerleme kaydın başarıyla eklendi.')
    ).toBeVisible();
    await expect(
      page.getByText(/1 antrenman kaydı çevrimdışı kuyrukta bekliyor/i)
    ).toBeVisible();

    // Özet kartları ve geçmiş listesi güncellenir
    await expect(page.getByText('1 Hafta', { exact: true })).toBeVisible();
    await expect(page.getByText('1 Oturum', { exact: true })).toBeVisible();
    await expect(page.getByText('82.5 kg').first()).toBeVisible();
    await expect(page.getByText('E2E Bench Press Seansı').first()).toBeVisible();

    await context.setOffline(false);
  });

  test('mobil alt gezinme çubuğu: 5 sekme tek elle gezinme, aktif durum, korumalı rota ve masaüstünde gizleme', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const bottomNav = page.getByRole('navigation', {
      name: 'Mobil alt gezinme',
    });
    await expect(bottomNav).toBeVisible();

    // Sabit üst başlık + alt gezinme toplam yüksekliği %15 mobil sınırını aşmamalıdır
    const stickyHeights = await page.evaluate(() => {
      const header = document.querySelector('header');
      const nav = document.querySelector(
        'nav[aria-label="Mobil alt gezinme"]'
      );
      return {
        headerH: header ? header.getBoundingClientRect().height : 0,
        bottomH: nav ? nav.getBoundingClientRect().height : 0,
        vh: window.innerHeight,
      };
    });
    expect(
      (stickyHeights.headerH + stickyHeights.bottomH) / stickyHeights.vh
    ).toBeLessThanOrEqual(0.15);

    const anyLabelClipped = await bottomNav.evaluate((nav) => {
      const spans = Array.from(nav.querySelectorAll('button span:last-child'));
      return spans.some((el) => el.scrollWidth > el.clientWidth + 1);
    });
    expect(anyLabelClipped).toBe(false);

    const homeTab = bottomNav.getByRole('button', { name: 'Ana Sayfa' });
    const exploreTab = bottomNav.getByRole('button', { name: 'Keşfet' });
    const workoutsTab = bottomNav.getByRole('button', {
      name: 'Antrenmanlarım',
    });
    const classesTab = bottomNav.getByRole('button', {
      name: 'Ders Programı',
    });
    const membershipTab = bottomNav.getByRole('button', {
      name: 'Üyelik & QR',
    });

    await expect(homeTab).toHaveAttribute('aria-current', 'page');

    await exploreTab.click();
    await expect(page).toHaveURL(/\/kesfet$/);
    await expect(exploreTab).toHaveAttribute('aria-current', 'page');

    await classesTab.click();
    await expect(page).toHaveURL(/\/ders-programi$/);
    await expect(classesTab).toHaveAttribute('aria-current', 'page');

    await membershipTab.click();
    await expect(page).toHaveURL(/\/uyelik$/);
    await expect(membershipTab).toHaveAttribute('aria-current', 'page');

    // Misafir kullanıcı Antrenmanlarım sekmesine dokunduğunda giriş ekranına yönlendirilir
    await workoutsTab.click();
    await expect(page).toHaveURL(/\/giris$/);
    await expect(bottomNav).toBeHidden();

    // Masaüstü genişliğinde alt gezinme çubuğu gizlidir
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(
      page.getByRole('navigation', { name: 'Mobil alt gezinme' })
    ).toBeHidden();
  });

  test('URL query senkronizasyonu: Ekipman Rehberi ve Keşfet filtreleri URL parametrelerine yazılır, paylaşılır ve geri tuşuyla korunur', async ({
    page,
  }) => {
    // 1. Ekipman Rehberi: hedef, kas grubu, arama ve geri tuşu akışı
    await page.goto('/');
    const guideSection = page.locator('#alet-rehberi');
    await guideSection.scrollIntoViewIfNeeded();

    await guideSection
      .getByRole('button', { name: /Kas Gelişimi & Kuvvet/i })
      .click();
    await expect(page).toHaveURL(/\?goal=kas-gelistirme/);

    await guideSection.getByRole('button', { name: 'Sırt', exact: true }).click();
    await expect(page).toHaveURL(/goal=kas-gelistirme/);
    await expect(page).toHaveURL(/muscle=back/);

    const eqSearch = guideSection.getByPlaceholder(
      'İstasyon veya kas grubu ara...'
    );
    await eqSearch.fill('kürek');
    await expect(page).toHaveURL(/q=k(%C3%BC|ü)rek/i);
    await expect(
      guideSection.getByRole('heading', {
        name: 'Su Dirençli Kürek Ergometresi',
      })
    ).toBeVisible();

    // Tarayıcı geri tuşu arama parametresini kaldırıp önceki Sırt filtresini korumalıdır
    await page.goBack();
    await expect(page).toHaveURL(/goal=kas-gelistirme/);
    await expect(page).toHaveURL(/muscle=back/);
    await expect(page).not.toHaveURL(/q=/);
    await expect(eqSearch).toHaveValue('');

    // Paylaşılan derin bağlantı doğrudan ilgili hedef, kas grubu ve istasyonu açar
    await page.goto('/?goal=kilo-verme&muscle=legs&q=ko%C5%9Fu#alet-rehberi');
    await expect(
      guideSection.getByRole('heading', {
        name: 'Eğimli Performans Koşu Bandı',
      })
    ).toBeVisible();
    await expect(
      guideSection.getByPlaceholder('İstasyon veya kas grubu ara...')
    ).toHaveValue('koşu');

    // 2. Keşfet: arama, hedef, kas grubu, sıralama URL'ye yazılır ve geri tuşunda korunur
    await page.goto('/kesfet');
    const exploreSearch = page.getByPlaceholder(
      'Program adı, hareket adımı veya ekipman ara...'
    );
    await exploreSearch.fill('bench');
    await expect(page).toHaveURL(/\/kesfet\?q=bench/);

    await page.getByRole('button', { name: 'Hipertrofi', exact: true }).click();
    await page.getByRole('button', { name: 'Göğüs', exact: true }).click();
    await page.locator('#explore-sort').selectOption('most-liked');

    await expect(page).toHaveURL(/q=bench/);
    await expect(page).toHaveURL(/goal=kas-gelistirme/);
    await expect(page).toHaveURL(/muscle=chest/);
    await expect(page).toHaveURL(/sort=most-liked/);

    // Geri tuşu bir önceki sıralama/filtre adımına dönerken diğer filtreleri korur
    await page.goBack();
    await expect(page).toHaveURL(/q=bench/);
    await expect(page).toHaveURL(/goal=kas-gelistirme/);
    await expect(page).toHaveURL(/muscle=chest/);
    await expect(page).not.toHaveURL(/sort=most-liked/);

    // Paylaşılan Keşfet URL'si doğrudan açıldığında tüm input ve çipler senkronize yüklenir
    await page.goto('/kesfet?q=squat&goal=baslangic&muscle=legs&category=Kuvvet');
    await expect(exploreSearch).toHaveValue('squat');
    await expect(page.locator('#explore-sort')).toHaveValue('newest');
  });

  test('route prefetching: Navbar bağlantısı ve CTA üzerinde hover/focus yapıldığında ilgili lazy chunk önceden yüklenir', async ({
    page,
  }) => {
    const exploreChunkRequests: string[] = [];
    const preRegChunkRequests: string[] = [];

    page.on('request', (req) => {
      const url = req.url();
      if (/\/src\/ExplorePage\.tsx(\?|$)/.test(url)) {
        exploreChunkRequests.push(url);
      }
      if (/\/src\/PreRegistrationPage\.tsx(\?|$)/.test(url)) {
        preRegChunkRequests.push(url);
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const heroPreRegBtn = page
      .locator('#main-content')
      .getByRole('button', { name: /Ön Kayıt Ol/i });
    await expect(heroPreRegBtn).toBeVisible();

    expect(exploreChunkRequests.length).toBe(0);
    expect(preRegChunkRequests.length).toBe(0);

    // Navbar "Keşfet" bağlantısı üzerine gelindiğinde chunk önceden yüklenir
    const desktopExploreLink = page
      .locator('header nav')
      .getByRole('link', { name: 'Keşfet' });
    await Promise.all([
      page.waitForResponse((res) =>
        /\/src\/ExplorePage\.tsx(\?|$)/.test(res.url())
      ),
      desktopExploreLink.hover(),
    ]);
    expect(exploreChunkRequests.length).toBe(1);

    // Aynı bağlantıya tekrar focus verildiğinde ikinci kez ağ isteği atılmaz
    await desktopExploreLink.focus();
    await page.waitForTimeout(150);
    expect(exploreChunkRequests.length).toBe(1);

    // Hero "Ön Kayıt Ol" CTA butonu üzerinde hover yapıldığında ön kayıt chunk'ı yüklenir
    await Promise.all([
      page.waitForResponse((res) =>
        /\/src\/PreRegistrationPage\.tsx(\?|$)/.test(res.url())
      ),
      heroPreRegBtn.hover(),
    ]);
    expect(preRegChunkRequests.length).toBe(1);

    // Tıklama sonrası yeni bir ExplorePage isteği olmadan sayfaya geçiş yapılır
    await desktopExploreLink.click();
    await expect(page).toHaveURL(/\/kesfet$/);
    await expect(
      page.getByPlaceholder('Program adı, hareket adımı veya ekipman ara...')
    ).toBeVisible();
    expect(exploreChunkRequests.length).toBe(1);
  });

  test('çevrimdışı mutasyon kuyruğu (IndexedDB): internet kesildiğinde set ve kilo kayıtlarını IndexedDB de bekletir ve sayfa geçişinde korur', async ({
    page,
    context,
  }) => {
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });

    // Çevrimdışı geçiş sırasında SPA rota chunk'larının hazır olması için Keşfet ve Antrenmanlarım rotalarını çevrimiçi önbelleğe al
    await page.locator('header').getByRole('link', { name: 'Keşfet' }).click();
    await expect(page).toHaveURL(/\/kesfet$/);
    await expect(
      page.getByPlaceholder('Program adı, hareket adımı veya ekipman ara...')
    ).toBeVisible();

    await page.getByRole('button', { name: /E2E Sporcu/i }).click();
    await page.getByRole('button', { name: 'Antrenmanlarım' }).click();
    await expect(page).toHaveURL(/\/antrenmanlarim$/);
    await expect(
      page.getByRole('heading', { name: 'Antrenmanlarım' })
    ).toBeVisible();
    await expect(
      page
        .locator('#workout-tracker-anchor')
        .getByRole('button', { name: 'Antrenman Kaydı Ekle' })
    ).toBeVisible();

    // Ağ bağlantısını kes -> NetworkStatusBanner çevrimdışı modunu gösterir
    await context.setOffline(true);
    await expect(
      page.getByText('İnternet bağlantınız kesildi. Çevrimdışı moddasınız.')
    ).toBeVisible();

    // 1. Çevrimdışı antrenman set/ağırlık kaydı ekle
    await page
      .locator('#workout-tracker-anchor')
      .getByRole('button', { name: 'Antrenman Kaydı Ekle' })
      .click();
    await page.locator('#log-title').fill('E2E Çevrimdışı Squat');
    await page.locator('#log-muscle').selectOption('Bacak');
    await page.locator('#log-sets').fill('5');
    await page.locator('#log-weight').fill('105');
    await page.locator('#log-duration').fill('40');
    await page
      .getByRole('button', { name: 'İlerleme Kaydını Kaydet' })
      .click();

    await expect(
      page.getByText(/1 antrenman kaydı çevrimdışı kuyrukta bekliyor/i)
    ).toBeVisible();

    // 2. Çevrimdışı vücut kilo ölçümü ekle
    await page.getByRole('button', { name: 'Ölçüm Ekle' }).click();
    await page.locator('#weight-kg-input').fill('79.4');
    await page.getByRole('button', { name: 'Ölçümü Kaydet' }).click();

    await expect(
      page.getByText(/1 kilo\/ölçüm kaydı çevrimdışı kuyrukta bekliyor/i)
    ).toBeVisible();
    await expect(
      page.getByText(/2 kayıt IndexedDB çevrimdışı kuyruğunda bekliyor/i)
    ).toBeVisible();

    // 3. Gerçek tarayıcı IndexedDB store içinde her iki mutasyonun kalıcı olarak yazıldığını doğrula
    const idbRecords = await page.evaluate(async () => {
      return await new Promise<Array<{ collection: string; action: string }>>(
        (resolve, reject) => {
          const req = window.indexedDB.open('akin_fitness_offline_db', 1);
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction('mutations', 'readonly');
            const store = tx.objectStore('mutations');
            const getAllReq = store.getAll();
            getAllReq.onsuccess = () => {
              resolve(
                (getAllReq.result || []).map(
                  (r: { collection: string; action: string }) => ({
                    collection: r.collection,
                    action: r.action,
                  })
                )
              );
            };
            getAllReq.onerror = () => reject(getAllReq.error);
          };
          req.onerror = () => reject(req.error);
        }
      );
    });

    expect(idbRecords).toHaveLength(2);
    expect(idbRecords).toEqual(
      expect.arrayContaining([
        { collection: 'workoutLogs', action: 'create' },
        { collection: 'weightLogs', action: 'create' },
      ])
    );

    // 4. Başka rotaya gidip geri dönüldüğünde IndexedDB'den kayıtlar geri yüklenir
    await page.locator('header').getByRole('link', { name: 'Keşfet' }).click();
    await expect(page).toHaveURL(/\/kesfet$/);
    await expect(
      page.getByText(/2 kayıt IndexedDB çevrimdışı kuyruğunda bekliyor/i)
    ).toBeVisible();

    await page.getByRole('button', { name: /E2E Sporcu/i }).click();
    await page.getByRole('button', { name: 'Antrenmanlarım' }).click();
    await expect(page).toHaveURL(/\/antrenmanlarim$/);
    await expect(page.getByText('E2E Çevrimdışı Squat').first()).toBeVisible();
    await expect(page.getByText('79.4 kg').first()).toBeVisible();

    // 5. Çevrimdışı bekleyen antrenman kaydı silindiğinde IndexedDB kuyruğundan düşer
    await page
      .getByRole('button', { name: /E2E Çevrimdışı Squat kaydını sil/i })
      .click();
    await expect(
      page.getByText(/1 kayıt IndexedDB çevrimdışı kuyruğunda bekliyor/i)
    ).toBeVisible();

    await context.setOffline(false);
  });

  test('etkileşimli SVG kas haritası ve gelişim grafiği tooltip/tarih aralığı kontrolleri', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    const guideSection = page.locator('#alet-rehberi');
    await guideSection.scrollIntoViewIfNeeded();

    // Vücut haritasını aç ve SVG kas bölgesine tıkla
    const bodyMapToggle = guideSection.getByRole('button', {
      name: 'Vücut Haritası',
    });
    await bodyMapToggle.click();

    const interactiveMap = guideSection.locator('#interactive-muscle-map-filter');
    await expect(interactiveMap).toBeVisible();

    const chestRegion = interactiveMap.getByRole('button', {
      name: /Göğüs \(Pektoral\)/i,
    });
    await chestRegion.click();
    await expect(page).toHaveURL(/muscle=chest/);
    await expect(
      guideSection.getByText(/Önerilen Ekipman Rotası \(2 İstasyon\)/i)
    ).toBeVisible();
    await expect(
      interactiveMap.locator('strong', { hasText: 'Göğüs' })
    ).toBeVisible();

    // İstasyon içi kas anatomisi diyagramı da klavye odak ve rol açıklamasını gösterir
    const latPulldownRegion = guideSection
      .locator('[aria-label="Ön kas görünümü"]')
      .getByRole('button', { name: /Göğüs \(Pektoral\)/i });
    await latPulldownRegion.focus();
    await expect(
      guideSection.getByRole('button', { name: /Filtreleri Sıfırla/i }).first()
    ).toBeVisible();

    // Oturum açıp Antrenmanlarım sayfasında grafik tooltip & özel tarih aralığı filtresini doğrula
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });
    await page.getByRole('button', { name: /E2E Sporcu/i }).click();
    await page.getByRole('button', { name: 'Antrenmanlarım' }).click();
    await expect(page).toHaveURL(/\/antrenmanlarim$/);
    await expect(
      page.getByRole('heading', { name: 'Antrenmanlarım' })
    ).toBeVisible();

    // İki farklı tarihte antrenman kaydı oluştur (Firestore yerine çevrimdışı kuyruk ile yerel kayıt)
    await context.setOffline(true);

    const addLogBtn = page
      .locator('#workout-tracker-anchor')
      .getByRole('button', { name: 'Antrenman Kaydı Ekle' });
    await addLogBtn.click();
    await page.locator('#log-title').fill('Göğüs Günü 1');
    await page.locator('#log-muscle').selectOption('Göğüs');
    await page.locator('#log-date').fill('2026-11-10');
    await page.locator('#log-sets').fill('4');
    await page.locator('#log-weight').fill('70');
    await page
      .getByRole('button', { name: 'İlerleme Kaydını Kaydet' })
      .click();
    await expect(page.getByText('Göğüs Günü 1').first()).toBeVisible();

    await addLogBtn.click();
    await page.locator('#log-title').fill('Göğüs Günü 2');
    await page.locator('#log-muscle').selectOption('Göğüs');
    await page.locator('#log-date').fill('2026-11-27');
    await page.locator('#log-sets').fill('4');
    await page.locator('#log-weight').fill('75');
    await page
      .getByRole('button', { name: 'İlerleme Kaydını Kaydet' })
      .click();
    await expect(page.getByText('Göğüs Günü 2').first()).toBeVisible();

    // Zaman içi değişim grafiğinde klavye odak + ArrowLeft ile floating tooltip'i doğrula
    const trendChart = page
      .getByRole('group', { name: /Zaman içi değişim grafiği/i })
      .first();
    await trendChart.scrollIntoViewIfNeeded();
    await trendChart.focus();
    const tooltip = page.getByTestId('chart-floating-tooltip').first();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('75 kg');
    await trendChart.press('ArrowLeft');
    await expect(tooltip).toContainText('70 kg');

    // Özel tarih aralığı filtresi başlangıç/bitiş inputlarını açar
    const customRangeBtn = page
      .getByRole('button', { name: 'Özel' })
      .first();
    await customRangeBtn.click();
    await expect(
      page.getByLabel('Başlangıç tarihi').first()
    ).toBeVisible();
    await expect(page.getByLabel('Bitiş tarihi').first()).toBeVisible();

    await context.setOffline(false);
  });

  test('salon içi antrenman modu araçları: plaka hesaplayıcı, 1RM tahmini, süperset/dropset ve bitiş özet kartı (Story/PNG)', async ({
    page,
    context,
  }) => {
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });

    await page.getByRole('button', { name: /E2E Sporcu/i }).click();
    await page.getByRole('button', { name: 'Antrenmanlarım' }).click();
    await expect(page).toHaveURL(/\/antrenmanlarim$/);
    await expect(
      page.getByRole('heading', { name: 'Antrenmanlarım' })
    ).toBeVisible();

    // Antrenman Modu & Sayaç modalını aç
    await page
      .getByRole('button', { name: 'Antrenman Modu & Sayaç' })
      .click();
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();

    // 1. Plaka Hesaplayıcı sekmesini aç ve 100 kg için plaka dizilimini doğrula
    await modal.getByRole('tab', { name: 'Plaka Hesaplayıcı' }).click();
    const plateInput = modal.locator('#plate-calc-target-weight');
    await plateInput.fill('100');
    await expect(modal.getByText('1 × 25 kg')).toBeVisible();
    await expect(modal.getByText('1 × 15 kg')).toBeVisible();

    // 2. 1RM Tahmini sekmesine geç ve plakaya aktar
    await modal.getByRole('tab', { name: '1RM Tahmini' }).click();
    await modal.locator('#one-rm-weight').fill('80');
    await modal.locator('#one-rm-reps').fill('8');
    await expect(modal.getByTestId('estimated-1rm-value')).toContainText(
      '99.5 kg'
    );

    // 3. Canlı Antrenman sekmesinde Süperset & Dropset kaydet
    await modal.getByRole('tab', { name: 'Canlı Antrenman' }).click();
    await modal.getByRole('button', { name: 'Süperset' }).click();
    await modal.locator('#set-logger-paired-exercise').fill('Incline Fly');
    await modal.getByRole('button', { name: 'Süperseti Kaydet' }).click();

    await modal.getByRole('button', { name: 'Dropset' }).click();
    await modal.getByRole('button', { name: 'Dropseti Kaydet' }).click();

    // Offline moda alıp antrenmanı bitir -> Özet Görsel Kartı (Story 9:16 / Kare 1:1) açılır
    await context.setOffline(true);
    await modal
      .getByRole('button', { name: 'Antrenmanı Bitir ve Kaydet' })
      .click();

    const summaryCard = modal.getByTestId('workout-completion-summary-card');
    await expect(summaryCard).toBeVisible();
    await expect(
      summaryCard.getByText('Antrenman Tamamlandı ve Kaydedildi!')
    ).toBeVisible();
    await expect(summaryCard.getByText(/Süperset:\s*1/)).toBeVisible();
    await expect(summaryCard.getByText(/Dropset:\s*1/)).toBeVisible();
    await expect(
      summaryCard.getByRole('button', { name: 'Story PNG İndir' })
    ).toBeVisible();

    await summaryCard.getByRole('button', { name: 'Kare (1:1)' }).click();
    await expect(
      summaryCard.getByRole('button', { name: 'Kare PNG İndir' })
    ).toBeVisible();

    await summaryCard.getByRole('button', { name: 'Kapat' }).click();
    await expect(modal).toBeHidden();

    await context.setOffline(false);
  });

  test('aylık challenge ve mikro topluluk: katılım, antrenmanla otomatik ilerleme, rozet kazanımı ve katılımcı görünümü', async ({
    page,
    context,
  }) => {
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });

    // 1. Keşfet sayfasında Aylık Challenge & Mikro Topluluk bölümünü aç
    await page.getByRole('button', { name: 'Keşfet' }).first().click();
    await expect(page).toHaveURL(/\/kesfet$/);

    const challengeSection = page.getByTestId('monthly-challenges-section');
    await expect(challengeSection).toBeVisible();
    await expect(
      challengeSection.getByText('Bu Ay 12 Gün Salona Gel')
    ).toBeVisible();
    await expect(
      challengeSection.getByText('Toplam 10 Ton Hacim')
    ).toBeVisible();

    // 2. "Toplam 10 Ton Hacim" meydan okumasına katıl ve Mikro Topluluk listesini görüntüle
    const volumeCard = challengeSection.locator(
      '[data-testid$="_volume10t"]'
    );
    await volumeCard
      .getByRole('button', { name: 'Meydan Okumaya Katıl' })
      .click();
    await expect(volumeCard.getByText('Katıldın')).toBeVisible();

    await volumeCard
      .getByRole('button', { name: /Mikro Topluluk/i })
      .click();
    const communityPanel = challengeSection.getByTestId(
      'micro-community-panel'
    );
    await expect(communityPanel).toBeVisible();
    await expect(communityPanel.getByText('E S.')).toBeVisible();

    // 3. Antrenmanlarım'a geçip 10 ton barajını aşan bir antrenman kaydet
    await page.getByRole('button', { name: /E2E Sporcu/i }).click();
    await page.getByRole('button', { name: 'Antrenmanlarım' }).click();
    await expect(page).toHaveURL(/\/antrenmanlarim$/);
    await expect(
      page.getByRole('heading', { name: 'Antrenmanlarım' })
    ).toBeVisible();

    await context.setOffline(true);
    const addLogBtn = page
      .locator('#workout-tracker-anchor')
      .getByRole('button', { name: 'Antrenman Kaydı Ekle' });
    await addLogBtn.click();
    await page.locator('#log-title').fill('10 Ton Hacim Seansı');
    await page.locator('#log-muscle').selectOption('Bacak');
    await page.locator('#log-sets').fill('50');
    await page.locator('#log-weight').fill('210');
    await page
      .getByRole('button', { name: 'İlerleme Kaydını Kaydet' })
      .click();
    await expect(
      page.getByText('10 Ton Hacim Seansı').first()
    ).toBeVisible();

    // 4. Aynı sayfada Aylık Challenge kartının %100'e ulaşıp "10 Ton Kulübü Rozeti" kilidini açtığını doğrula
    const workoutsChallengeSection = page.getByTestId(
      'monthly-challenges-section'
    );
    await workoutsChallengeSection.scrollIntoViewIfNeeded();
    await expect(
      workoutsChallengeSection.getByText('1 Rozet Kazanıldı')
    ).toBeVisible();

    const completedVolumeCard = workoutsChallengeSection.locator(
      '[data-testid$="_volume10t"]'
    );
    await expect(completedVolumeCard.getByText('%100')).toBeVisible();
    await expect(
      completedVolumeCard.getByText('Rozet Kazanıldı')
    ).toBeVisible();

    await context.setOffline(false);
  });

  test('beslenme barkod okuyucu ve günlük su tüketimi widget akışı', async ({
    page,
    context,
  }) => {
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });

    await page.route('**/api/nutrition/barcode**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          found: true,
          product: {
            barcode: '8690504065104',
            productName: 'E2E Proteinli Kakaolu Süt',
            brand: 'FitMilk',
            caloriesPer100g: 62,
            proteinPer100g: 10,
            carbsPer100g: 5,
            fatPer100g: 0.5,
            servingSizeGrams: 330,
            servingLabel: '1 şişe (330 ml)',
            source: 'openfoodfacts',
          },
        }),
      });
    });

    await page.goto('/beslenme');
    await expect(
      page.getByRole('heading', { name: 'Beslenme ve Kalori Takibi' })
    ).toBeVisible();

    // 1. Günlük Su Tüketimi Widget'ı hızlı ekleme kontrolü (çevrimdışı dayanıklı)
    const waterWidget = page.getByTestId('daily-water-widget');
    await expect(waterWidget).toBeVisible();
    await context.setOffline(true);

    await waterWidget.getByRole('button', { name: /500 ml/i }).click();
    await waterWidget.getByRole('button', { name: /200 ml/i }).click();
    await expect(page.getByTestId('water-liters-readout')).toContainText(
      '0.70 L'
    );

    // 2. Paketli ürün barkodu okutup porsiyonla öğün kaydetme
    await context.setOffline(false);
    await page.getByTestId('open-barcode-scanner-btn').click();
    const modal = page.getByTestId('barcode-scanner-modal');
    await expect(modal).toBeVisible();

    await modal
      .getByLabel('Paketli ürün barkod numarası')
      .fill('8690504065104');
    await modal.getByRole('button', { name: 'Ürünü Bul' }).click();

    const foundCard = modal.getByTestId('barcode-found-product');
    await expect(foundCard).toBeVisible();
    await expect(
      foundCard.getByRole('heading', { name: 'E2E Proteinli Kakaolu Süt' })
    ).toBeVisible();

    await modal.locator('#barcode-portion-grams').fill('200');
    await expect(foundCard.getByText('124 kcal')).toBeVisible();

    await context.setOffline(true);
    await modal
      .getByRole('button', { name: 'Öğünü Doğrudan Kaydet' })
      .click();
    await expect(modal).toBeHidden();
    await expect(
      page.getByText('E2E Proteinli Kakaolu Süt (FitMilk)').first()
    ).toBeVisible();
    await expect(page.getByText('124 kcal').first()).toBeVisible();

    await context.setOffline(false);
  });

  test('grup dersleri .ics takvim dışa aktarma ve tarayıcı push bildirimi izni akışı', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['notifications']);
    // chrome-headless-shell lacks a notification delegate and reports 'denied';
    // bridge Notification.permission ('default' -> requestPermission() -> 'granted') for E2E.
    await page.addInitScript(() => {
      let currentPerm: NotificationPermission = 'default';
      class MockNotification {
        static get permission(): NotificationPermission {
          return currentPerm;
        }
        static async requestPermission(): Promise<NotificationPermission> {
          currentPerm = 'granted';
          return currentPerm;
        }
        title: string;
        options?: NotificationOptions;
        onclick: ((this: Notification, ev: Event) => unknown) | null = null;
        constructor(title: string, options?: NotificationOptions) {
          this.title = title;
          this.options = options;
        }
        close() {}
      }
      Object.defineProperty(window, 'Notification', {
        configurable: true,
        writable: true,
        value: MockNotification,
      });
    });
    await signInThroughUi(page, { displayName: 'E2E Sporcu' });

    await page.goto('/ders-programi');
    await expect(
      page.getByRole('heading', { name: 'Salon Doluluğu & Grup Dersleri' })
    ).toBeVisible();

    // 1. Ders programını .ics olarak indir ve RFC 5545 + VALARM -PT60M içeriğini doğrula
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Programı İndir (.ics)' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('akin-fitness-ders-programi.ics');

    const fs = await import('fs');
    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();
    const icsText = fs.readFileSync(downloadedPath!, 'utf-8');
    expect(icsText).toContain('BEGIN:VCALENDAR');
    expect(icsText).toContain('RRULE:FREQ=WEEKLY');
    expect(icsText).toContain('BEGIN:VALARM');
    expect(icsText).toContain('TRIGGER:-PT60M');

    // 2. Ders hatırlatması push bildirimlerini aç ve durumun güncellendiğini doğrula
    await page.getByRole('button', { name: '1 Saat Kala Bildirim Aç' }).click();
    await expect(
      page.getByRole('button', { name: 'Ders Hatırlatması Açık' })
    ).toBeVisible();

    // 3. Bildirim zili açılır menüsünde push tercih kutularının görünür ve aktif olduğunu doğrula
    await page.getByRole('button', { name: /Bildirimler/i }).click();
    await expect(page.getByText('Randevu onayı & 1 saat kala')).toBeVisible();
    await expect(page.getByText('Kayıtlı derslere 1 saat kala')).toBeVisible();
  });

  test('sanal POS ödeme başlatma, doğrulama ve indirilebilir A4 PDF makbuz akışı', async ({
    page,
  }) => {
    await signInThroughUi(page, {
      displayName: 'E2E Sporcu',
    });

    await page.route('**/api/payments/providers', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          stripeConfigured: true,
          iyzicoConfigured: true,
          iyzicoMode: 'sandbox',
          activeProviders: ['iyzico', 'stripe'],
        }),
      });
    });

    let capturedCheckoutBody: Record<string, unknown> | null = null;
    await page.route('**/api/payments/checkout', async (route) => {
      const authHeader = route.request().headers()['authorization'] || '';
      expect(authHeader.startsWith('Bearer ')).toBe(true);
      capturedCheckoutBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          provider: 'stripe',
          checkoutUrl:
            '/uyelik?posStatus=success&posProvider=stripe&sessionId=cs_test_e2e_999',
        }),
      });
    });

    await page.route('**/api/payments/verify', async (route) => {
      const body = route.request().postDataJSON() as {
        provider?: string;
        sessionId?: string;
      };
      expect(body.provider).toBe('stripe');
      expect(body.sessionId).toBe('cs_test_e2e_999');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          verified: true,
          provider: 'stripe',
          providerTransactionId: 'pi_test_e2e_999',
          receiptNumber: 'AF-2026-E2E99900',
          paidAmountTry: 3900,
          currency: 'TRY',
          purpose: 'membership',
          packageId: 'quarterly',
          cardLast4: '4242',
          cardBrand: 'VISA',
        }),
      });
    });

    await page.goto('/uyelik');
    await expect(
      page.getByRole('heading', { name: 'Üyelik Paketleri & Salona QR Giriş' })
    ).toBeVisible();

    // 1. Kredi / Banka Kartı seçiliyken Sanal POS seçicisinin göründüğünü doğrula ve Stripe'ı seç
    await expect(page.getByText('Sanal POS Altyapısı:')).toBeVisible();
    await page.getByRole('button', { name: /Stripe/i }).click();

    // 2. 3 Aylık Gelişim Paketi ile Sanal POS checkout başlat -> doğrulama URL'sine yönlenir ve Makbuz Modalı açılır
    await page.getByRole('button', { name: 'Üyeliği Başlat' }).nth(1).click();

    const receiptDialog = page.getByRole('dialog');
    await expect(receiptDialog).toBeVisible({ timeout: 15000 });
    expect(capturedCheckoutBody).toEqual({
      provider: 'stripe',
      purpose: 'membership',
      packageId: 'quarterly',
    });

    await expect(receiptDialog.getByText('Ödeme Makbuzu (PDF)')).toBeVisible();
    await expect(
      receiptDialog.getByText(/AF-2026-E2E99900/)
    ).toBeVisible();
    await expect(receiptDialog.getByText(/VISA •••• 4242/)).toBeVisible();
    await expect(receiptDialog.getByText('3250.00 ₺')).toBeVisible();
    await expect(receiptDialog.getByText('650.00 ₺')).toBeVisible();

    // 3. Gerçek %PDF-1.4 makbuz dosyasının indirildiğini doğrula
    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      receiptDialog.getByRole('button', { name: 'Makbuz PDF İndir' }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toBe(
      'akin-fitness-makbuz-AF-2026-E2E99900.pdf'
    );

    const fs = await import('fs');
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBytes = fs.readFileSync(pdfPath!);
    expect(pdfBytes.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    expect(pdfBytes.subarray(-10).toString('latin1')).toContain('%%EOF');

    // 4. Makbuz modalını kapat ve ödeme geçmişi satırındaki "Makbuz PDF" düğmesinden tekrar açılabildiğini doğrula
    await receiptDialog.getByRole('button', { name: 'Kapat' }).click();
    await expect(receiptDialog).toBeHidden();
    await page.getByRole('button', { name: 'Makbuz PDF' }).first().click();
    await expect(receiptDialog).toBeVisible();
    await expect(receiptDialog.getByText(/AF-2026-E2E99900/)).toBeVisible();
  });
});
