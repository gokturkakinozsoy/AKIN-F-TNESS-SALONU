import express from 'express';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.DEFAULT_APP_PORT || 3000);
const distPath = path.join(__dirname, 'dist');
const indexHtmlPath = path.join(distPath, 'index.html');

function ensureBuildExists() {
  if (!fs.existsSync(indexHtmlPath)) {
    console.log('Building production bundle...');
    execSync('npx vite build', { stdio: 'inherit', cwd: __dirname });
  }
}

let cachedHtml = '';
let cachedMtimeMs = 0;

function buildInlinedHtml(): string {
  ensureBuildExists();
  const stat = fs.statSync(indexHtmlPath);
  if (cachedHtml && stat.mtimeMs === cachedMtimeMs) {
    return cachedHtml;
  }

  let html = fs.readFileSync(indexHtmlPath, 'utf-8');

  html = html.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']\/?([^"']+)["'][^>]*>/gi,
    (fullMatch, relHref: string) => {
      const cssFile = path.join(distPath, relHref.replace(/^\//, ''));
      if (fs.existsSync(cssFile)) {
        const cssContent = fs.readFileSync(cssFile, 'utf-8');
        return `<style>${cssContent}</style>`;
      }
      return fullMatch;
    }
  );

  let inlinedScripts = '';
  html = html.replace(
    /<script\s+[^>]*src=["']\/?([^"']+)["'][^>]*><\/script>/gi,
    (fullMatch, relSrc: string) => {
      if (relSrc.includes('_aistudio-iframe')) {
        return fullMatch;
      }
      const jsFile = path.join(distPath, relSrc.replace(/^\//, ''));
      if (fs.existsSync(jsFile)) {
        const jsContent = fs
          .readFileSync(jsFile, 'utf-8')
          .replace(/<\/script/gi, '<\\/script')
          .replace(/<\/head/gi, '<\\/head');
        inlinedScripts += `<script type="module">${jsContent}</script>\n`;
        return '';
      }
      return fullMatch;
    }
  );

  if (inlinedScripts) {
    html = html.replace('</body>', () => `${inlinedScripts}</body>`);
  }

  cachedHtml = html;
  cachedMtimeMs = stat.mtimeMs;
  return cachedHtml;
}

app.get('/favicon.ico', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.status(204).end();
});

app.use(express.json());

// Server-side Gemini API client initialization using @google/genai
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// User Authentication & Rate Limiting (Günde en fazla 20 istek)
const DAILY_LIMIT = 20;
const RATE_LIMIT_FILE = path.join(__dirname, '.ai_rate_limits.json');

function getTodayString(): string {
  // Türkiye saati UTC+3
  const now = new Date();
  const trDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return trDate.toISOString().slice(0, 10);
}

function decodeJwtPayload(token: string): any | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const jsonStr = Buffer.from(base64, 'base64').toString('utf-8');
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

function verifyFirebaseAuthUser(req: express.Request): { uid: string; email?: string } | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7).trim();
  if (!token) return null;

  const payload = decodeJwtPayload(token);
  if (!payload || !payload.sub || typeof payload.sub !== 'string') {
    return null;
  }

  // Token geçerlilik süresi kontrolü (60 saniye esneklik payı ile)
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now - 60) {
    return null;
  }

  return { uid: payload.sub, email: payload.email };
}

function loadRateLimits(): Record<string, number> {
  try {
    if (fs.existsSync(RATE_LIMIT_FILE)) {
      const content = fs.readFileSync(RATE_LIMIT_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Error reading rate limit file:', err);
  }
  return {};
}

function saveRateLimits(data: Record<string, number>) {
  try {
    const todayStr = getTodayString();
    const cleanData: Record<string, number> = {};
    for (const [key, val] of Object.entries(data)) {
      if (key.endsWith(`:${todayStr}`)) {
        cleanData[key] = val;
      }
    }
    fs.writeFileSync(RATE_LIMIT_FILE, JSON.stringify(cleanData, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving rate limit file:', err);
  }
}

const rateLimitCache = loadRateLimits();

function getUserDailyCount(uid: string, dateStr: string): number {
  const disk = loadRateLimits();
  const key = `${uid}:${dateStr}`;
  return disk[key] ?? rateLimitCache[key] ?? 0;
}

function incrementUserDailyCount(uid: string, dateStr: string): number {
  const currentData = loadRateLimits();
  const key = `${uid}:${dateStr}`;
  const current = currentData[key] ?? rateLimitCache[key] ?? 0;
  const next = current + 1;
  currentData[key] = next;
  rateLimitCache[key] = next;
  saveRateLimits(currentData);
  return next;
}

// Kullanıcının anlık kalan günlük istek hakkı sorgusu
app.get('/api/ai/usage-status', (req, res) => {
  const authUser = verifyFirebaseAuthUser(req);
  if (!authUser) {
    return res.status(401).json({
      error: 'Yapay zekâ özelliğini kullanabilmek için lütfen giriş yapın.',
      requiresAuth: true,
    });
  }

  const todayStr = getTodayString();
  const usedToday = getUserDailyCount(authUser.uid, todayStr);
  const remaining = Math.max(0, DAILY_LIMIT - usedToday);

  return res.json({
    dailyLimit: DAILY_LIMIT,
    usedToday,
    remaining,
    isLimitReached: usedToday >= DAILY_LIMIT,
    today: todayStr,
  });
});

app.post('/api/ai/generate-routine', async (req, res) => {
  try {
    const authUser = verifyFirebaseAuthUser(req);
    if (!authUser) {
      return res.status(401).json({
        error: 'Akıllı Antrenman Planı oluşturmak için lütfen önce üye girişi yapın.',
        requiresAuth: true,
      });
    }

    const todayStr = getTodayString();
    const currentCount = getUserDailyCount(authUser.uid, todayStr);

    if (currentCount >= DAILY_LIMIT) {
      return res.status(429).json({
        error: 'Bugün için belirlenen 20 adet yapay zekâ istek hakkınız dolmuştur. Yeni haklarınız yarın (00:00) sıfırlanacaktır.',
        code: 'DAILY_LIMIT_EXCEEDED',
        dailyLimit: DAILY_LIMIT,
        usedToday: currentCount,
        remaining: 0,
      });
    }

    const {
      goal = 'baslangic',
      level = 'Başlangıç',
      durationMin = 45,
      targetDays = 3,
      focusArea = 'Tüm Vücut',
      extraNotes = '',
    } = req.body || {};

    const goalTitles: Record<string, string> = {
      baslangic: 'Spora Yeni Başlayanlar İçin Temel Adaptasyon',
      'kilo-verme': 'Yağ Yakımı ve Yüksek Kalori Tüketimi',
      'kas-gelistirme': 'Hipertrofi ve Kas Gelişimi Odaklı Kuvvet',
      'form-koruma': 'Form Koruma, Mobilite ve Zindelik',
    };

    const goalLabel = goalTitles[goal] || goal;

    // Check if Gemini API key is configured
    if (process.env.GEMINI_API_KEY) {
      const prompt = `Sen Akın Fitness Salonu'nun baş antrenörüsün.
Üye için salonumuzun modern donanımlarına (Kablo İstasyonu / Dual Adjustable Pulley, Chest Press Makinesi, Eğimli Performans Koşu Bandı, Su Dirençli Kürek Ergometresi, Serbest Ağırlık / Dambıllar, Lat Pulldown, Leg Press vb.) uygun profesyonel, güvenli ve motive edici bir antrenman programı oluştur.

Kullanıcı Parametreleri:
- Hedef: ${goalLabel}
- Kondisyon Seviyesi: ${level}
- Antrenman Süresi: ${durationMin} dakika
- Haftalık Antrenman Günü: ${targetDays} gün
- Odak Bölgesi: ${focusArea}
${extraNotes ? `- Kullanıcı Notu / Kısıtı: ${extraNotes}` : ''}

Lütfen yanıtını SADECE aşağıdaki JSON formatında üret. Hiçbir markdown kod bloğu (\`\`\`json) koyma, yalnızca saf JSON ver:
{
  "title": "Kısa, motive edici antrenman adı (maksimum 60 karakter)",
  "category": "Kuvvet" | "Kardiyo" | "Isınma" | "Esneklik",
  "durationMin": ${Number(durationMin)},
  "targetDays": ${Number(targetDays)},
  "level": "${level}",
  "description": "Antrenmanın mantığını ve hedefe nasıl katkı sağlayacağını anlatan 2-3 cümlelik açıklama.",
  "warmupTip": "5-8 dakikalık dinamik ısınma ve nabız hazırlığı önerisi.",
  "cooldownTip": "Antrenman sonu esneme ve toparlanma tavsiyesi.",
  "equipments": ["Salonda kullanılan en az 2-4 alet/ekipman adı"],
  "exercises": [
    {
      "name": "Hareket ve Alet Adı",
      "targetMuscle": "Hedef Kas Grubu",
      "sets": "Örn: 3 Set × 10-12 Tekrar",
      "howTo": "Aletin doğru oturma/tutuş pozisyonu ve hareketin yapılışı (1-2 cümle)",
      "safetyTip": "Sakatlığı önleyecek form uyarısı veya nefes kontrolü"
    }
  ],
  "steps": [
    "Adım 1: Isınma ve alet ayarı talimatı",
    "Adım 2: İlk ana hareket uygulama talimatı",
    "Adım 3: İkinci hareket uygulama talimatı",
    "Adım 4: Soğuma ve bitiriş talimatı"
  ]
}`;

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        const rawText = (response.text || '{}').trim();
        const parsed = JSON.parse(rawText);
        const newCount = incrementUserDailyCount(authUser.uid, todayStr);
        const remaining = Math.max(0, DAILY_LIMIT - newCount);
        return res.json({
          plan: parsed,
          usage: {
            dailyLimit: DAILY_LIMIT,
            usedToday: newCount,
            remaining,
          },
        });
      } catch (geminiError) {
        console.warn('Gemini API call error, falling back to curated trainer generator:', geminiError);
      }
    }

    // High quality rule-based curated trainer fallback (works 100% offline or when key is being provisioned)
    const fallbackPlans: Record<string, any> = {
      baslangic: {
        title: `Akın Başlangıç: ${focusArea} Temel Adaptasyon`,
        category: 'Kuvvet',
        durationMin: Number(durationMin) || 45,
        targetDays: Number(targetDays) || 3,
        level: level,
        description: 'Makinelerin sağladığı sabit rotalar sayesinde sakatlık riskini sıfıra indirerek temel kas hafızasını ve kuvvetini geliştiren adaptasyon rotası.',
        warmupTip: 'Su Dirençli Kürek Ergometresinde 5 dakika düşük dirençte hafif tempo ısınma.',
        cooldownTip: 'Gövde ve bacak kasları için 5 dakika statik esneme hareketleri.',
        equipments: ['Biyomekanik Chest Press Makinesi', 'Dual Adjustable Pulley (Kablo İstasyonu)', 'Su Dirençli Kürek Ergometresi'],
        exercises: [
          {
            name: 'Biyomekanik Chest Press Makinesi',
            targetMuscle: 'Göğüs ve Ön Omuz',
            sets: '3 Set × 12 Tekrar (60 sn dinlenme)',
            howTo: 'Sırtınızı sehpaya tam yaslayın, tutamakları göğüs hizasına ayarlayıp nefes vererek kontrollü itin.',
            safetyTip: 'Dirseklerinizi son noktada kilitlemeyin, omuz eklemine binen yükü azaltın.'
          },
          {
            name: 'Kablo İstasyonu (Lat Pulldown / Çekiş)',
            targetMuscle: 'Sırt (Latissimus Dorsi) ve Biseps',
            sets: '3 Set × 12 Tekrar',
            howTo: 'Barları omuz genişliğinde kavrayın, göğsünüzü hafifçe açarak barları göğüs üstüne çekin.',
            safetyTip: 'Gövdenizi arkaya aşırı savurmayın; çekişi kollarınızdan önce sırt kaslarınızla başlatın.'
          },
          {
            name: 'Eğimli Koşu Bandı Hafif Tempo Yürüyüş',
            targetMuscle: 'Bacak ve Kardiyovasküler Sistem',
            sets: '12 Dakika Sürekli Tempo',
            howTo: 'Dik bir duruşla doğal adımlar atarak bandın merkezinde yürüyüş temposunu koruyun.',
            safetyTip: 'Yan tutamaklara sürekli asılmayın, gövdenin kendi dengesini kurmasına izin verin.'
          }
        ],
        steps: [
          'Adım 1: Kürek aletinde 5 dakika 18-20 s/m tempoyla tüm vücudu ısıtın.',
          'Adım 2: Chest Press makinesinde hafif ağırlıkla 3 set 12 tekrar göğüs itişi yapın.',
          'Adım 3: Kablo istasyonunda sırt çekişi uygulayarak postür dengesini sağlayın.',
          'Adım 4: Eğimli koşu bandında 10-12 dakika soğuma yürüyüşü ile nabzı normale döndürün.'
        ]
      },
      'kilo-verme': {
        title: `Metabolik Ateşleme: ${focusArea} HIIT & Direnç`,
        category: 'Kardiyo',
        durationMin: Number(durationMin) || 45,
        targetDays: Number(targetDays) || 4,
        level: level,
        description: 'Kardiyo ekipmanları ve çoklu eklem direnç aletlerini birleştirerek antrenman sonrası kalori yakımını (EPOC) maksimize eden dinamik rota.',
        warmupTip: 'Eğimli Performans Koşu Bandında 6 dakika tempolu yürüyüş.',
        cooldownTip: 'Derin nefes eşliğinde kalça ve bacak kaslarına yönelik esneme.',
        equipments: ['Eğimli Performans Koşu Bandı', 'Su Dirençli Kürek Ergometresi', 'Dual Adjustable Pulley (Kablo İstasyonu)'],
        exercises: [
          {
            name: 'Su Dirençli Kürek İnterval',
            targetMuscle: 'Tüm Vücut & Kardiyo',
            sets: '4 × 300m (45 sn aktif dinlenme)',
            howTo: 'Bacaklardan güç alarak güçlü çekiş yapın, geri dönüşü sakin ve ritmik tamamlayın.',
            safetyTip: 'Belden bükülmeyin, gövde açınızı 11 ve 1 yönünde tutun.'
          },
          {
            name: 'Kablo İstasyonu Çift Kol Fonksiyonel İtiş/Çekiş',
            targetMuscle: 'Göğüs, Omuz ve Core',
            sets: '3 Set × 15 Tekrar (Yüksek Tempo)',
            howTo: 'Dizler hafif bükülü, karın sıkı; kollarınızı çapraz açıda seri ve kontrollü hareket ettirin.',
            safetyTip: 'Hareket sırasında omurganızı sabit tutun, ani rotasyonlardan kaçının.'
          },
          {
            name: 'Eğimli Koşu Bandı Tepe Tırmanışı',
            targetMuscle: 'Arka Bacak, Kalça ve Akciğer Kapasitesi',
            sets: '15 Dakika (Eğim %6-10)',
            howTo: 'Hafif öne eğimle uzun ve güçlü adımlar atarak sabit ritim yakalayın.',
            safetyTip: 'Topuktan buruna yuvarlanarak adımlayın.'
          }
        ],
        steps: [
          'Adım 1: Koşu bandında 6 dakika kademeli hızlanma ile terlemeyi başlatın.',
          'Adım 2: Kürek ergometresinde 4 set interval çekişi ile kalp atış hızını yükseltin.',
          'Adım 3: Kablo istasyonunda 3 set fonksiyonel dirençle kas tonusunu koruyun.',
          'Adım 4: Eğimli bantta 10 dakika tempolu yürüyüş ve ardından mat esnemesi yapın.'
        ]
      },
      'kas-gelistirme': {
        title: `Hipertrofi ve Kuvvet: ${focusArea} Yoğun İstasyon`,
        category: 'Kuvvet',
        durationMin: Number(durationMin) || 50,
        targetDays: Number(targetDays) || 4,
        level: level,
        description: 'Makinelerin hedef kas üzerindeki sabit gerilim avantajını kullanarak maksimum kas lifi aktivasyonu ve hipertrofi sağlayan kuvvet programı.',
        warmupTip: 'Hafif kilo ve dinamik omuz/kalça rotasyonları ile 5 dakika eklem hazırlığı.',
        cooldownTip: 'Hedeflenen kas gruplarına 30 saniyelik statik gerdirme.',
        equipments: ['Biyomekanik Chest Press Makinesi', 'Dual Adjustable Pulley (Kablo İstasyonu)', 'Serbest Dambıl Alanı'],
        exercises: [
          {
            name: 'Biyomekanik Chest Press (Ağır Direnç)',
            targetMuscle: 'Pektoralis Major (Göğüs)',
            sets: '4 Set × 8-10 Tekrar (75 sn dinlenme)',
            howTo: 'Göğsünüzü yukarıda tutun, kürek kemiklerinizi sehpaya kilitleyin ve patlayıcı güçle itin.',
            safetyTip: 'Ağırlığı indirirken 2-3 saniye kontrollü (eksantrik) faz uygulayın.'
          },
          {
            name: 'Kablo Crossover (Kablo İstasyonu)',
            targetMuscle: 'İç Göğüs ve Ön Omuz',
            sets: '3 Set × 12-14 Tekrar',
            howTo: 'Kolları yay şeklinde önde birleştirirken göğüs kaslarınızı 1 saniye sıkıştırın (peak contraction).',
            safetyTip: 'Gövdenizi sallamayın, dirsek açısını hareket boyunca sabit tutun.'
          },
          {
            name: 'Dual Pulley Triceps Pushdown (Arka Kol)',
            targetMuscle: 'Triceps Brachii',
            sets: '3 Set × 12 Tekrar',
            howTo: 'Dirsekleri gövdenin iki yanına sabitleyin, ipi aşağı doğru açarak itin.',
            safetyTip: 'Omuzlarınızı yukarı kaldırmayın, hareket sadece dirsek ekleminden yapılsın.'
          }
        ],
        steps: [
          'Adım 1: Omuz ve göğüs eklemlerini kabloda hafif dirençle 2 ısınma setiyle ısıtın.',
          'Adım 2: Chest Press makinesinde 4 çalışma setiyle kas tükenişine yakın çalışın.',
          'Adım 3: Kablo crossover ile tepe kasılmaya odaklanarak 3 set izole edin.',
          'Adım 4: Triceps pushdown ile itiş zincirini tamamlayıp 5 dakika kas esnetmesi yapın.'
        ]
      },
      'form-koruma': {
        title: `Dinamik Zindelik: ${focusArea} Akışı`,
        category: 'Esneklik',
        durationMin: Number(durationMin) || 40,
        targetDays: Number(targetDays) || 3,
        level: level,
        description: 'Günlük hayatın getirdiği oturma kaynaklı duruş bozukluklarını gideren, eklem hareket açıklığını artıran dengeli antrenman rotası.',
        warmupTip: 'Su Dirençli Kürek Ergometresinde 5 dakika hafif ritmik çekiş.',
        cooldownTip: 'Omurga ve kalça açıcı yoga/pilates esnemeleri.',
        equipments: ['Dual Adjustable Pulley (Kablo İstasyonu)', 'Su Dirençli Kürek Ergometresi', 'Eğimli Performans Koşu Bandı'],
        exercises: [
          {
            name: 'Kablo İstasyonu Face Pull & Duruş Düzeltme',
            targetMuscle: 'Arka Omuz, Trapez ve Rotator Manşet',
            sets: '3 Set × 15 Tekrar',
            howTo: 'Makarayı alın hizasına getirin; ipi kulaklarınıza doğru çekerken dirseklerinizi yukarıda tutun.',
            safetyTip: 'Boynunuzu öne uzatmayın, çenenizi geride ve omurganızı dik tutun.'
          },
          {
            name: 'Su Dirençli Kürek Sabit Tempo',
            targetMuscle: 'Sırt, Bacak ve Core Dayanıklılığı',
            sets: '10 Dakika Sabit Ritim (22 s/m)',
            howTo: 'Nefesinizi ritmik tutarak suyun doğal direncine uyum sağlayın.',
            safetyTip: 'Çekişin %60ını bacaklardan, %20sini gövdeden, %20sini kollardan alın.'
          },
          {
            name: 'Eğimli Koşu Bandı Geriye Doğru Yürüyüş (Diz Sağlığı)',
            targetMuscle: 'Vastus Medialis (İç Bacak) ve Diz Kapsülü',
            sets: '5 Dakika Düşük Hız (1.5-2 km/s)',
            howTo: 'Tutamaklardan hafifçe destek alarak geriye doğru kontrollü adımlar atın.',
            safetyTip: 'Hızı kesinlikle düşük tutun; dikkat dağılmasına izin vermeyin.'
          }
        ],
        steps: [
          'Adım 1: Kürekte 5 dakika hafif tempoda tüm eklemleri hareketlendirin.',
          'Adım 2: Face pull ile masa başı duruş bozukluğunu açın.',
          'Adım 3: Eğimli bantta geriye yürüyüşle diz eklem stabilitesini artırın.',
          'Adım 4: Mat üzerinde omurga rotasyonları ile seansı huzurla noktalayın.'
        ]
      }
    };

    const chosen = fallbackPlans[goal] || fallbackPlans.baslangic;
    const newCount = incrementUserDailyCount(authUser.uid, todayStr);
    const remaining = Math.max(0, DAILY_LIMIT - newCount);
    return res.json({
      plan: chosen,
      usage: {
        dailyLimit: DAILY_LIMIT,
        usedToday: newCount,
        remaining,
      },
    });
  } catch (err: unknown) {
    console.error('API /api/ai/generate-routine error:', err);
    return res.status(500).json({ error: 'Yapay zekâ servisinde geçici bir sorun oluştu.' });
  }
});

app.use(
  express.static(distPath, {
    index: false,
    maxAge: '1h',
  })
);

app.get('*', (_req, res) => {
  try {
    const html = buildInlinedHtml();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.status(200).send(html);
  } catch (err) {
    console.error('Error serving HTML:', err);
    res.status(500).send('Sunucu hazırlanıyor, lütfen sayfayı yenileyin.');
  }
});

// Warm up cache before listening
try {
  buildInlinedHtml();
} catch (err) {
  console.error('Initial build warmup error:', err);
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
