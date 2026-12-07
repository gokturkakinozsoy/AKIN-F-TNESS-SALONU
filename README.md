# Akın Fitness Salonu — Akıllı Salon Rehberi, Üyelik ve Antrenör Platformu

Akın Fitness Salonu için geliştirilmiş tam kapsamlı spor salonu yönetim ve üye deneyim uygulamasıdır. Üyeler için ekipman video/form rehberi, gelişim grafikleri, beslenme/kalori takibi, QR giriş, bildirimler, KVKK veri hakları ve yapay zekâ destekli güvenli antrenman/beslenme planlayıcı; antrenörler için koçluk paneli ve yöneticiler için istatistik, rol yönetimi ve yedekleme araçları sunar.

---

## Teknoloji Yığını ve Mimari

- **İstemci (SPA):** React 19, TypeScript, Vite (`cssCodeSplit`, `React.lazy` kod bölme, `manualChunks`), Tailwind CSS v4
- **Yönlendirme & Veri Yönetimi:** `react-router-dom` (gerçek URL rotaları ve `/rutin/:id` derin bağlantıları), `@tanstack/react-query`
- **Formlar & Doğrulama:** `react-hook-form`, `@hookform/resolvers/zod`, paylaşılan `zod` şemaları (`shared/schemas/workoutSchemas.ts`)
- **Veritabanı & Kimlik Doğrulama:** Firebase Authentication + Cloud Firestore (`firestore.rules` ile rol bazlı erişim kontrolü; roller `/userRoles/{uid}` ve `/admins/{uid}` koleksiyonlarında profilden izole tutulur)
- **Sunucu & API:** Vercel Serverless Functions (`api/ai/*`) + yerel geliştirme ve bağımsız Node üretimi için Express (`server.ts` -> `dist-server/server.js`)
- **Yapay Zekâ Güvenlik Katmanı:** `@google/genai`, ortam değişkeni tabanlı model (`GEMINI_MODEL`), atomik günlük/anlık kota kontrolü, sakatlık kısıtlarına karşı belirlenimci güvenlik filtresi ve tıbbi tavsiye uyarısı
- **Hata İzleme & Hız Sınırı:** `@sentry/react` + sunucu Sentry raporlayıcısı (`api/_lib/sentry.ts`), yapılandırılmış AI olay günlüğü (`api/_lib/aiLogger.ts`), Upstash Redis / Vercel KV dağıtık IP hız sınırı
- **PWA, Çevrimdışı Senkron, SEO, Erişilebilirlik & Çoklu Dil:** `vite-plugin-pwa` (Workbox çevrimdışı önbellek ve Firestore IndexedDB kalıcılığı + yerel antrenman kuyruğu), `i18next` (`TR` / `EN`), `sonner` toast bildirimleri, modal odak tuzağı / `Esc` desteği, `sitemap.xml`, `robots.txt`, `og-image.png`, rota bazlı HTML meta enjeksiyonu (`shared/seo/routeMeta.ts`) ve Schema.org `ExerciseGym` JSON-LD

---

## URL Rotaları

| Yol | Açıklama | Yetki |
| --- | --- | --- |
| `/` | Ana sayfa, Canlı Alet Rehberi, SSS | Herkese açık |
| `/kesfet` & `/rutin/:id` | Topluluk rotaları ve paylaşılabilir rutin detayı | Herkese açık |
| `/uyelik` | Üyelik paketleri, ödeme geçmişi ve QR giriş | Üye (paketler herkese açık) |
| `/beslenme` | Kalori, makro, su takibi ve AI beslenme önerileri | Herkese açık / Üye kayıtları |
| `/on-kayit` | Salon tanıtım / ön kayıt formu | Herkese açık |
| `/kvkk` | KVKK Aydınlatma Metni, JSON veri indirme ve hesap silme | Herkese açık / Üye işlemleri |
| `/antrenmanlarim`, `/paylas`, `/favoriler`, `/profil` | Kişisel gelişim grafikleri, rutin paylaşımı ve profil | Giriş yapmış üye |
| `/antrenor` | Antrenör koçluk ve randevu yönetim paneli | `antrenor` veya `yonetici` |
| `/yonetim` | Yönetici istatistikleri, rol atama ve yedekleme | `yonetici` |

---

## Kurulum ve Yerel Geliştirme

### 1. Gereksinimler

- Node.js **20+** (önerilen: **22 LTS**)
- npm **10+**
- Firebase CLI (`npm install -g firebase-tools`) — kuralları ve indeksleri dağıtmak veya Firestore Emulator testlerini çalıştırmak için
- Java **21+** — yalnızca yerel `@firebase/rules-unit-testing` Firestore Emulator testleri için

### 2. Bağımlılıkların Kurulumu

```bash
npm ci
```

### 3. Ortam Değişkenleri (`.env`)

`.env.example` dosyasını `.env` olarak kopyalayın ve değerleri doldurun:

```bash
cp .env.example .env
```

| Değişken | Zorunlu mu? | Açıklama |
| --- | --- | --- |
| `GEMINI_API_KEY` | AI özellikleri için evet | Google AI Studio / Google Cloud Gemini API anahtarı (yalnızca sunucuda okunur) |
| `GEMINI_MODEL` | Hayır | Kullanılacak Gemini model adı (varsayılan: `gemini-4-hydrogen`) |
| `UPSTASH_REDIS_REST_URL` | Önerilen (Prod) | Upstash Redis REST URL'i (serverless örnekler arası paylaşılan IP hız sınırı) |
| `UPSTASH_REDIS_REST_TOKEN` | Önerilen (Prod) | Upstash Redis REST token'ı (`KV_REST_API_URL` / `KV_REST_API_TOKEN` de desteklenir) |
| `SENTRY_DSN` | Hayır | Sunucu tarafı (`/api/*`) Sentry hata izleme DSN adresi |
| `VITE_SENTRY_DSN` | Hayır | İstemci tarafı (`@sentry/react`) Sentry hata izleme DSN adresi |
| `APP_URL` | Önerilen (Prod) | CORS doğrulaması için uygulamanın üretim alan adı (`https://...`) |
| `VITE_FIREBASE_*` | İsteğe bağlı | `firebase-applet-config.json` kullanılmıyorsa istemci Firebase yapılandırması |
| `VITE_FIREBASE_RECAPTCHA_SITE_KEY` | İsteğe bağlı | Firebase App Check (reCAPTCHA v3) site anahtarı |

### 4. Geliştirme Sunucusunu Başlatma

Geliştirme modunda `tsx server.ts`, Vite dev middleware'ini Express API uçlarıyla (`/api/ai/*`) birlikte **3000** portunda çalıştırır:

```bash
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

---

## Firebase Kurulumu, İlk Yönetici Atama ve Kuralların Dağıtımı

### 1. Firebase Kimlik Doğrulama ve Firestore

1. Firebase Console üzerinden **Email/Password** kimlik doğrulama yöntemini etkinleştirin.
2. `firebase-applet-config.json` içindeki `projectId` ve `firestoreDatabaseId` değerlerinin projenizle eşleştiğinden emin olun.

### 2. İlk Yönetici (`admins/{uid}`) Tanımlama

Güvenlik kurallarında (`firestore.rules`) sabit yönetici e-postası **bulunmaz** ve istemciden `/admins` koleksiyonuna yazma kapalıdır. İlk yöneticiyi yetkilendirmek için:

1. Uygulamadan yönetici olacak hesapla kayıt olun ve Firebase Authentication konsolundan kullanıcının **UID** değerini kopyalayın.
2. Firebase Console -> Firestore Database içinde `admins` koleksiyonunda belge kimliği **tam olarak bu UID** olacak şekilde bir doküman oluşturun (ör. `{ "active": true }`).
3. Alternatif olarak Firebase Admin SDK ile kullanıcıya `{ admin: true, role: "yonetici" }` custom claim tanımlayabilirsiniz.
4. Yönetici giriş yaptıktan sonra **Yönetim Paneli** üzerinden diğer üyelere `kullanici` veya `antrenor` rolü (`/userRoles/{uid}`) atayabilir.

### 3. Firestore Güvenlik Kuralları ve İndekslerin Dağıtımı

```bash
# Kurallarda sözdizimi ve güvenlik denetimi
npm run lint:rules

# Kuralları ve bileşik indeksleri Firebase'e dağıtma
firebase deploy --only firestore:rules,firestore:indexes
```

---

## Üretim Derlemesi ve Dağıtım (Vercel & Node)

### 1. Dağıtık Hız Sınırı (Upstash Redis / Vercel KV)

Serverless fonksiyonlarda IP bazlı hız sınırının (`checkIpBurstLimit`) tüm örnekler arasında tutarlı çalışması için Upstash Redis veya Vercel KV veritabanı oluşturup `UPSTASH_REDIS_REST_URL` ve `UPSTASH_REDIS_REST_TOKEN` (veya `KV_REST_API_URL` / `KV_REST_API_TOKEN`) değişkenlerini tanımlayın. Tanımlanmadığında sistem yerel bellek yedeklemesine düşer.

### 2. Vercel Üzerine Dağıtım

`vercel.json` dosyası şu güvenlik başlıklarını ve SPA yönlendirmelerini otomatik uygular:
- `Content-Security-Policy` (Firebase, Google reCAPTCHA, YouTube video rehberleri ve Sentry izinleriyle)
- `X-Frame-Options: DENY` ve `frame-ancestors 'none'`
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (`camera=(self)`)

```bash
# Vercel CLI ile dağıtım
npx vercel --prod
```

Vercel Dashboard -> Project Settings -> Environment Variables bölümüne `GEMINI_API_KEY`, `GEMINI_MODEL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `APP_URL` ve isteğe bağlı Sentry DSN değerlerini eklemeyi unutmayın.

### 3. Bağımsız Node.js Üretim Derlemesi ve Çalıştırma

Geliştirme (`tsx server.ts`) ve üretim akışları ayrılmıştır. Üretimde `vite build` istemci paketini `dist/` içine, `esbuild` ise sunucu kodunu `dist-server/server.js` içine derler:

```bash
npm run build
npm run start
```

---

## Test ve Kalite Kontrolleri

| Komut | Açıklama |
| --- | --- |
| `npm run lint` | TypeScript tip denetimi (`tsc --noEmit`) |
| `npm run lint:rules` | `@firebase/eslint-plugin-security-rules` ile `firestore.rules` denetimi |
| `npm run test` | Vitest birim ve React Testing Library bileşen testleri (`tests/unit/*`) |
| `npm run test:rules` | Statik `firestore.rules`, `firebase-blueprint.json` ve `firestore.indexes.json` doğrulaması |
| `npm run test:rules:emulator` | Firebase Firestore Emulator ile `@firebase/rules-unit-testing` davranış testleri (`tests/rules/*`) |
| `npm run test:e2e` | Playwright ile uçtan uca tarayıcı testleri (`e2e/*`) |

GitHub Actions iş akışı (`.github/workflows/ci.yml`), her push ve pull request'te tip kontrolü, kural denetimi, birim testleri, emulator güvenlik testleri, üretim derlemesi ve Playwright E2E testlerini otomatik çalıştırır.
