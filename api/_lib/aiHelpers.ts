import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Gemini API istemcisi: process.env.GEMINI_API_KEY üzerinden çalışır
export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const DAILY_LIMIT = 20;

// Vercel serverless ortamında ve Linux konteynerlerinde os.tmpdir() (/tmp) yazılabilir dizindir
const RATE_LIMIT_FILE = path.join(os.tmpdir(), 'ai_rate_limits.json');

export function getTodayString(): string {
  // Türkiye saati UTC+3
  const now = new Date();
  const trDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return trDate.toISOString().slice(0, 10);
}

let inMemoryRateLimitCache: Record<string, number> = {};

export function decodeJwtPayload(token: string): any | null {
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

export function verifyFirebaseAuthUser(req: any): { uid: string; email?: string } | null {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7).trim();
  if (!token) return null;

  const payload = decodeJwtPayload(token);
  if (!payload || !payload.sub || typeof payload.sub !== 'string') {
    return null;
  }

  // Token geçerlilik süresi (60 saniye esneklik payı ile)
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now - 60) {
    return null;
  }

  return { uid: payload.sub, email: payload.email };
}

export function loadRateLimits(): Record<string, number> {
  try {
    if (fs.existsSync(RATE_LIMIT_FILE)) {
      const content = fs.readFileSync(RATE_LIMIT_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      inMemoryRateLimitCache = { ...inMemoryRateLimitCache, ...parsed };
      return inMemoryRateLimitCache;
    }
  } catch {
    // Okuma hatası durumunda hafıza önbelleği devrede kalır
  }
  return inMemoryRateLimitCache;
}

export function saveRateLimits(data: Record<string, number>) {
  try {
    const todayStr = getTodayString();
    const cleanData: Record<string, number> = {};
    for (const [key, val] of Object.entries(data)) {
      if (key.endsWith(`:${todayStr}`)) {
        cleanData[key] = val;
      }
    }
    inMemoryRateLimitCache = cleanData;
    fs.writeFileSync(RATE_LIMIT_FILE, JSON.stringify(cleanData, null, 2), 'utf-8');
  } catch {
    // Sunucusuz ortamda dosya kilitli olsa bile hafıza önbelleği çalışmaya devam eder
  }
}

export function getUserDailyCount(uid: string, dateStr: string): number {
  const disk = loadRateLimits();
  const key = `${uid}:${dateStr}`;
  return disk[key] ?? inMemoryRateLimitCache[key] ?? 0;
}

export function incrementUserDailyCount(uid: string, dateStr: string): number {
  const currentData = loadRateLimits();
  const key = `${uid}:${dateStr}`;
  const current = currentData[key] ?? inMemoryRateLimitCache[key] ?? 0;
  const next = current + 1;
  currentData[key] = next;
  saveRateLimits(currentData);
  return next;
}

export function getFallbackPlan(
  goal: string,
  focusArea: string,
  level: string,
  durationMin: number,
  targetDays: number
) {
  const fallbackPlans: Record<string, any> = {
    baslangic: {
      title: `Akın Başlangıç: ${focusArea} Temel Adaptasyon`,
      category: 'Kuvvet',
      durationMin: Number(durationMin) || 45,
      targetDays: Number(targetDays) || 3,
      level: level,
      description:
        'Makinelerin sağladığı sabit rotalar sayesinde sakatlık riskini sıfıra indirerek temel kas hafızasını ve kuvvetini geliştiren adaptasyon rotası.',
      warmupTip:
        'Su Dirençli Kürek Ergometresinde 5 dakika düşük dirençte hafif tempo ısınma.',
      cooldownTip: 'Gövde ve bacak kasları için 5 dakika statik esneme hareketleri.',
      equipments: [
        'Biyomekanik Chest Press Makinesi',
        'Dual Adjustable Pulley (Kablo İstasyonu)',
        'Su Dirençli Kürek Ergometresi',
      ],
      exercises: [
        {
          name: 'Biyomekanik Chest Press Makinesi',
          targetMuscle: 'Göğüs ve Ön Omuz',
          sets: '3 Set × 12 Tekrar (60 sn dinlenme)',
          howTo:
            'Sırtınızı sehpaya tam yaslayın, tutamakları göğüs hizasına ayarlayıp nefes vererek kontrollü itin.',
          safetyTip:
            'Dirseklerinizi son noktada kilitlemeyin, omuz eklemine binen yükü azaltın.',
        },
        {
          name: 'Kablo İstasyonu (Lat Pulldown / Çekiş)',
          targetMuscle: 'Sırt (Latissimus Dorsi) ve Biseps',
          sets: '3 Set × 12 Tekrar',
          howTo:
            'Barları omuz genişliğinde kavrayın, göğsünüzü hafifçe açarak barları göğüs üstüne çekin.',
          safetyTip:
            'Gövdenizi arkaya aşırı savurmayın; çekişi kollarınızdan önce sırt kaslarınızla başlatın.',
        },
        {
          name: 'Eğimli Koşu Bandı Hafif Tempo Yürüyüş',
          targetMuscle: 'Bacak ve Kardiyovasküler Sistem',
          sets: '12 Dakika Sürekli Tempo',
          howTo:
            'Dik bir duruşla doğal adımlar atarak bandın merkezinde yürüyüş temposunu koruyun.',
          safetyTip:
            'Yan tutamaklara sürekli asılmayın, gövdenin kendi dengesini kurmasına izin verin.',
        },
      ],
      steps: [
        'Adım 1: Kürek aletinde 5 dakika 18-20 s/m tempoyla tüm vücudu ısıtın.',
        'Adım 2: Chest Press makinesinde hafif ağırlıkla 3 set 12 tekrar göğüs itişi yapın.',
        'Adım 3: Kablo istasyonunda sırt çekişi uygulayarak postür dengesini sağlayın.',
        'Adım 4: Eğimli koşu bandında 10-12 dakika soğuma yürüyüşü ile nabzı normale döndürün.',
      ],
    },
    'kilo-verme': {
      title: `Metabolik Ateşleme: ${focusArea} HIIT & Direnç`,
      category: 'Kardiyo',
      durationMin: Number(durationMin) || 45,
      targetDays: Number(targetDays) || 4,
      level: level,
      description:
        'Kardiyo ekipmanları ve çoklu eklem direnç aletlerini birleştirerek antrenman sonrası kalori yakımını (EPOC) maksimize eden dinamik rota.',
      warmupTip: 'Eğimli Performans Koşu Bandında 6 dakika tempolu yürüyüş.',
      cooldownTip: 'Derin nefes eşliğinde kalça ve bacak kaslarına yönelik esneme.',
      equipments: [
        'Eğimli Performans Koşu Bandı',
        'Su Dirençli Kürek Ergometresi',
        'Dual Adjustable Pulley (Kablo İstasyonu)',
      ],
      exercises: [
        {
          name: 'Su Dirençli Kürek İnterval',
          targetMuscle: 'Tüm Vücut & Kardiyo',
          sets: '4 × 300m (45 sn aktif dinlenme)',
          howTo:
            'Bacaklardan güç alarak güçlü çekiş yapın, geri dönüşü sakin ve ritmik tamamlayın.',
          safetyTip: 'Belden bükülmeyin, gövde açınızı 11 ve 1 yönünde tutun.',
        },
        {
          name: 'Kablo İstasyonu Çift Kol Fonksiyonel İtiş/Çekiş',
          targetMuscle: 'Göğüs, Omuz ve Core',
          sets: '3 Set × 15 Tekrar (Yüksek Tempo)',
          howTo:
            'Dizler hafif bükülü, karın sıkı; kollarınızı çapraz açıda seri ve kontrollü hareket ettirin.',
          safetyTip:
            'Hareket sırasında omurganızı sabit tutun, ani rotasyonlardan kaçının.',
        },
        {
          name: 'Eğimli Koşu Bandı Tepe Tırmanışı',
          targetMuscle: 'Arka Bacak, Kalça ve Akciğer Kapasitesi',
          sets: '15 Dakika (Eğim %6-10)',
          howTo:
            'Hafif öne eğimle uzun ve güçlü adımlar atarak sabit ritim yakalayın.',
          safetyTip: 'Topuktan buruna yuvarlanarak adımlayın.',
        },
      ],
      steps: [
        'Adım 1: Koşu bandında 6 dakika kademeli hızlanma ile terlemeyi başlatın.',
        'Adım 2: Kürek ergometresinde 4 set interval çekişi ile kalp atış hızını yükseltin.',
        'Adım 3: Kablo istasyonunda 3 set fonksiyonel dirençle kas tonusunu koruyun.',
        'Adım 4: Eğimli bantta 10 dakika tempolu yürüyüş ve ardından mat esnemesi yapın.',
      ],
    },
    'kas-gelistirme': {
      title: `Hipertrofi ve Kuvvet: ${focusArea} Yoğun İstasyon`,
      category: 'Kuvvet',
      durationMin: Number(durationMin) || 50,
      targetDays: Number(targetDays) || 4,
      level: level,
      description:
        'Makinelerin hedef kas üzerindeki sabit gerilim avantajını kullanarak maksimum kas lifi aktivasyonu ve hipertrofi sağlayan kuvvet programı.',
      warmupTip:
        'Hafif kilo ve dinamik omuz/kalça rotasyonları ile 5 dakika eklem hazırlığı.',
      cooldownTip:
        'Hedef kas gruplarını 30 saniyelik statik gerişlerle esnetin.',
      equipments: [
        'Biyomekanik Chest Press Makinesi',
        'Dual Adjustable Pulley (Kablo İstasyonu)',
        'Su Dirençli Kürek Ergometresi',
      ],
      exercises: [
        {
          name: 'Biyomekanik Chest Press (Ağır Direnç)',
          targetMuscle: 'Pectoralis Major (Göğüs) ve Triceps',
          sets: '4 Set × 8-10 Tekrar (90 sn dinlenme)',
          howTo:
            'Kürek kemiklerini arkada kilitleyin, ağırlığı 3 saniyede kontrollü indirip 1 saniyede patlayıcı şekilde itin.',
          safetyTip:
            'Omuzlarınızı yukarı kaldırmayın; göğüs kafesini daima açık tutun.',
        },
        {
          name: 'Kablo Crossover / Göğüs & Kol İzolasyonu',
          targetMuscle: 'İç Göğüs ve Ön Omuz',
          sets: '3 Set × 12-15 Tekrar (Tepe Noktada 1 sn Sıkıştırma)',
          howTo:
            'Kollarda sabit hafif bir dirsek açısı koruyarak kordonları göğsün önünde birleştirin.',
          safetyTip: 'Ağırlığı kollarınızla değil, göğüs kaslarınızı sıkarak çekin.',
        },
        {
          name: 'Kablo İstasyonu Halat Triceps Pushdown',
          targetMuscle: 'Arka Kol (Triceps Lateral & Medial Baş)',
          sets: '3 Set × 12 Tekrar',
          howTo:
            'Dirsekleri gövdeye sabitleyin, alt noktada halatı dışa doğru açarak tam gerilim sağlayın.',
          safetyTip:
            'Omuzlarınızdan ivme almayın, sadece ön kolların hareket etmesine izin verin.',
        },
      ],
      steps: [
        'Adım 1: Kürek ergometresinde 4 dakika hafif tempo ile dolaşımı hızlandırın.',
        'Adım 2: Chest Press makinesinde 1 hafif ısınma, ardından 4 ana kuvvet seti yapın.',
        'Adım 3: Kablo istasyonunda izolasyon hareketleriyle kası tüketin.',
        'Adım 4: Mat üzerinde göğüs ve kol esnemeleri yaparak seansı tamamlayın.',
      ],
    },
    'form-koruma': {
      title: `Fonksiyonel Zindelik: ${focusArea} Postür & Mobilite`,
      category: 'Esneklik',
      durationMin: Number(durationMin) || 40,
      targetDays: Number(targetDays) || 3,
      level: level,
      description:
        'Hareketsiz yaşamın ve masa başı çalışmanın getirdiği postür bozukluklarını gideren, eklem açıklığını artıran fonksiyonel rota.',
      warmupTip:
        'Kürek ergometresinde hafif tempoda omurga ve kalça mobilizasyonu.',
      cooldownTip: 'Boyun, sırt ve kalça çevresi için derin nefesli yoga esnemeleri.',
      equipments: [
        'Dual Adjustable Pulley (Kablo İstasyonu)',
        'Su Dirençli Kürek Ergometresi',
        'Eğimli Performans Koşu Bandı',
      ],
      exercises: [
        {
          name: 'Kablo İstasyonu Face Pull (Duruş Düzeltici)',
          targetMuscle: 'Arka Omuz, Trapez ve Rotator Manşet',
          sets: '3 Set × 15 Tekrar',
          howTo:
            'Halatı burun/alın seviyesine doğru çekerek dirsekleri geride ve yukarıda konumlandırın.',
          safetyTip: 'Başınızı öne uzatmayın, boynu omurga çizgisinde tutun.',
        },
        {
          name: 'Su Dirençli Kürek Postüral Çekiş',
          targetMuscle: 'Omurga Destek Kasları ve Core',
          sets: '10 Dakika Sabit ve Düzgün Ritim',
          howTo:
            'Gövdeyi dik tutarak her çekişin sonunda omuz bıçaklarını arkada birleştirin.',
          safetyTip:
            'Belinizi kamburlaştırmayın, bacak itişi ve gövde açısını senkronize edin.',
        },
        {
          name: 'Eğimli Koşu Bandı Geriye Doğru Yürüyüş (Diz Sağlığı)',
          targetMuscle: 'Vastus Medialis (İç Bacak) ve Diz Kapsülü',
          sets: '5 Dakika Düşük Hız (1.5-2 km/s)',
          howTo:
            'Tutamaklardan hafifçe destek alarak geriye doğru kontrollü adımlar atın.',
          safetyTip: 'Hızı kesinlikle düşük tutun; dikkat dağılmasına izin vermeyin.',
        },
      ],
      steps: [
        'Adım 1: Kürekte 5 dakika hafif tempoda tüm eklemleri hareketlendirin.',
        'Adım 2: Face pull ile masa başı duruş bozukluğunu açın.',
        'Adım 3: Eğimli bantta geriye yürüyüşle diz eklem stabilitesini artırın.',
        'Adım 4: Mat üzerinde omurga rotasyonları ile seansı huzurla noktalayın.',
      ],
    },
  };

  return fallbackPlans[goal] || fallbackPlans.baslangic;
}
