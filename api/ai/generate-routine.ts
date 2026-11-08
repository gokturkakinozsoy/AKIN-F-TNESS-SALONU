import {
  ai,
  verifyFirebaseAuthUser,
  getTodayString,
  getUserDailyCount,
  incrementUserDailyCount,
  DAILY_LIMIT,
  getFallbackPlan,
} from '../_lib/aiHelpers';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Yalnızca POST istekleri desteklenir.' });
  }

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
        error:
          'Bugün için belirlenen 20 adet yapay zekâ istek hakkınız dolmuştur. Yeni haklarınız yarın (00:00) sıfırlanacaktır.',
        code: 'DAILY_LIMIT_EXCEEDED',
        dailyLimit: DAILY_LIMIT,
        usedToday: currentCount,
        remaining: 0,
      });
    }

    const rawBody = req.body;
    const body = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody || {};

    const {
      goal = 'baslangic',
      level = 'Başlangıç',
      durationMin = 45,
      targetDays = 3,
      focusArea = 'Tüm Vücut',
      extraNotes = '',
    } = body;

    const goalTitles: Record<string, string> = {
      baslangic: 'Spora Yeni Başlayanlar İçin Temel Adaptasyon',
      'kilo-verme': 'Yağ Yakımı ve Yüksek Kalori Tüketimi',
      'kas-gelistirme': 'Hipertrofi ve Kas Gelişimi Odaklı Kuvvet',
      'form-koruma': 'Form Koruma, Mobilite ve Zindelik',
    };

    const goalLabel = goalTitles[goal] || goal;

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
        return res.status(200).json({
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

    const fallbackPlan = getFallbackPlan(goal, focusArea, level, durationMin, targetDays);
    const newCount = incrementUserDailyCount(authUser.uid, todayStr);
    const remaining = Math.max(0, DAILY_LIMIT - newCount);

    return res.status(200).json({
      plan: fallbackPlan,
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
}
