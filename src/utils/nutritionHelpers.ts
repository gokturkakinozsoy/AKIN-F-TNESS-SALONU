import type {
  AiNutritionMealSuggestion,
  DailyQuota,
  DietaryPreference,
  GoalId,
  MealLogDoc,
  MealType,
  WaterLogDoc,
} from '../types/fitness';
import { addDaysToDateStr, getTurkeyDateStr } from './membershipHelpers';

export const MEAL_TYPES: MealType[] = [
  'Kahvaltı',
  'Öğle',
  'Akşam',
  'Ara Öğün',
];

export const DIETARY_PREFERENCES: DietaryPreference[] = [
  'Dengeli',
  'Yüksek Protein',
  'Vejetaryen',
  'Ekonomik & Pratik',
];

export const NUTRITION_DISCLAIMER =
  'Bu modüldeki kalori/makro hesaplamaları, örnek öğün şablonları ve yapay zekâ önerileri yalnızca genel spor bilgilendirmesi ve takip motivasyonu amaçlıdır; profesyonel bir diyetisyen, beslenme uzmanı veya hekim tavsiyesinin yerine geçmez.';

export interface MacroTargetsValues {
  goal: GoalId;
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  waterTargetMl: number;
}

export function computeRecommendedTargets(
  goal: GoalId,
  weightKg: number = 74,
  heightCm: number = 175,
  weeklyDays: number = 3
): MacroTargetsValues {
  const safeWeight = Math.max(35, Math.min(200, Number(weightKg) || 74));
  const safeHeight = Math.max(130, Math.min(225, Number(heightCm) || 175));
  const safeDays = Math.max(1, Math.min(7, Number(weeklyDays) || 3));

  // Mifflin-St Jeor bazlı nötr referans BMR + aktivite çarpanı
  const estimatedBmr = 10 * safeWeight + 6.25 * safeHeight - 5 * 28 - 70;
  const activityFactor =
    safeDays >= 5 ? 1.55 : safeDays >= 3 ? 1.42 : 1.3;
  const maintenance = Math.round(estimatedBmr * activityFactor);

  let dailyCalorieTarget = maintenance;
  let proteinPerKg = 1.6;
  let fatShare = 0.27;

  if (goal === 'kilo-verme') {
    dailyCalorieTarget = Math.max(1450, maintenance - 420);
    proteinPerKg = 1.8;
    fatShare = 0.25;
  } else if (goal === 'kas-gelistirme') {
    dailyCalorieTarget = Math.min(4500, maintenance + 320);
    proteinPerKg = 2.0;
    fatShare = 0.24;
  } else if (goal === 'baslangic') {
    dailyCalorieTarget = maintenance;
    proteinPerKg = 1.5;
    fatShare = 0.28;
  } else {
    dailyCalorieTarget = maintenance;
    proteinPerKg = 1.65;
    fatShare = 0.27;
  }

  dailyCalorieTarget = Math.round(dailyCalorieTarget / 25) * 25;
  const proteinTargetG = Math.max(
    60,
    Math.min(280, Math.round(safeWeight * proteinPerKg))
  );
  const fatTargetG = Math.max(
    35,
    Math.min(140, Math.round((dailyCalorieTarget * fatShare) / 9))
  );
  const remainingForCarbs = Math.max(
    180,
    dailyCalorieTarget - proteinTargetG * 4 - fatTargetG * 9
  );
  const carbsTargetG = Math.max(
    50,
    Math.min(550, Math.round(remainingForCarbs / 4))
  );

  // Yaklaşık 35 ml/kg + egzersiz payı (250 ml yuvarlama)
  const rawWater = safeWeight * 35 + (safeDays >= 4 ? 350 : 200);
  const waterTargetMl = Math.max(
    1750,
    Math.min(4500, Math.round(rawWater / 250) * 250)
  );

  return {
    goal,
    dailyCalorieTarget,
    proteinTargetG,
    carbsTargetG,
    fatTargetG,
    waterTargetMl,
  };
}

export interface FoodPreset {
  id: string;
  mealType: MealType;
  foodName: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const COMMON_FOOD_PRESETS: FoodPreset[] = [
  {
    id: 'preset_oat_egg',
    mealType: 'Kahvaltı',
    foodName: 'Yulaf Ezmesi, Yarım Yağlı Süt ve 2 Haşlanmış Yumurta',
    portionLabel: '1 kase (50 g yulaf) + 2 yumurta',
    calories: 440,
    proteinG: 26,
    carbsG: 46,
    fatG: 16,
  },
  {
    id: 'preset_menemen',
    mealType: 'Kahvaltı',
    foodName: '3 Yumurtalı Domatesli Menemen + 2 Dilim Tam Buğday Ekmek',
    portionLabel: '1 porsiyon + 2 dilim ekmek',
    calories: 465,
    proteinG: 24,
    carbsG: 34,
    fatG: 24,
  },
  {
    id: 'preset_chicken_rice',
    mealType: 'Öğle',
    foodName: 'Izgara Tavuk Göğsü + Basmati Pirinç Pilavı + Mevsim Salata',
    portionLabel: '180 g tavuk + 180 g pilav',
    calories: 560,
    proteinG: 48,
    carbsG: 62,
    fatG: 10,
  },
  {
    id: 'preset_tuna_salad',
    mealType: 'Öğle',
    foodName: 'Zeytinyağlı Ton Balıklı Kinoa / Yeşil Salata',
    portionLabel: '160 g ton balığı + büyük kase',
    calories: 410,
    proteinG: 38,
    carbsG: 26,
    fatG: 16,
  },
  {
    id: 'preset_salmon_veggie',
    mealType: 'Akşam',
    foodName: 'Fırın Somon + Fırınlanmış Tatlı Patates ve Brokoli',
    portionLabel: '180 g somon + 150 g patates',
    calories: 580,
    proteinG: 40,
    carbsG: 38,
    fatG: 28,
  },
  {
    id: 'preset_meatballs_bulgur',
    mealType: 'Akşam',
    foodName: 'Izgara Yağsız Köfte + Bulgur Pilavı + Cacık',
    portionLabel: '160 g köfte + 150 g bulgur',
    calories: 540,
    proteinG: 38,
    carbsG: 48,
    fatG: 20,
  },
  {
    id: 'preset_yogurt_nuts',
    mealType: 'Ara Öğün',
    foodName: 'Süzme Yoğurt + Çiğ Badem + Yaban Mersini',
    portionLabel: '200 g yoğurt + 15 g badem',
    calories: 235,
    proteinG: 16,
    carbsG: 18,
    fatG: 11,
  },
  {
    id: 'preset_protein_banana',
    mealType: 'Ara Öğün',
    foodName: 'Whey Protein Shake + 1 Orta Boy Muz',
    portionLabel: '1 ölçek (30 g) + 1 muz',
    calories: 225,
    proteinG: 25,
    carbsG: 27,
    fatG: 2,
  },
];

const COMMON_FOOD_PRESETS_EN: FoodPreset[] = [
  {
    id: 'preset_oat_egg',
    mealType: 'Kahvaltı',
    foodName: 'Oatmeal with Semi-Skimmed Milk & 2 Boiled Eggs',
    portionLabel: '1 bowl (50 g oats) + 2 eggs',
    calories: 440,
    proteinG: 26,
    carbsG: 46,
    fatG: 16,
  },
  {
    id: 'preset_menemen',
    mealType: 'Kahvaltı',
    foodName: '3-Egg Tomato Menemen + 2 Slices Whole-Wheat Bread',
    portionLabel: '1 serving + 2 slices bread',
    calories: 465,
    proteinG: 24,
    carbsG: 34,
    fatG: 24,
  },
  {
    id: 'preset_chicken_rice',
    mealType: 'Öğle',
    foodName: 'Grilled Chicken Breast + Basmati Rice + Seasonal Salad',
    portionLabel: '180 g chicken + 180 g rice',
    calories: 560,
    proteinG: 48,
    carbsG: 62,
    fatG: 10,
  },
  {
    id: 'preset_tuna_salad',
    mealType: 'Öğle',
    foodName: 'Olive Oil Tuna & Quinoa / Green Salad',
    portionLabel: '160 g tuna + large bowl',
    calories: 410,
    proteinG: 38,
    carbsG: 26,
    fatG: 16,
  },
  {
    id: 'preset_salmon_veggie',
    mealType: 'Akşam',
    foodName: 'Baked Salmon + Roasted Sweet Potato & Broccoli',
    portionLabel: '180 g salmon + 150 g sweet potato',
    calories: 580,
    proteinG: 40,
    carbsG: 38,
    fatG: 28,
  },
  {
    id: 'preset_meatballs_bulgur',
    mealType: 'Akşam',
    foodName: 'Grilled Lean Meatballs + Bulgur Pilaf + Cacık',
    portionLabel: '160 g meatballs + 150 g bulgur',
    calories: 540,
    proteinG: 38,
    carbsG: 48,
    fatG: 20,
  },
  {
    id: 'preset_yogurt_nuts',
    mealType: 'Ara Öğün',
    foodName: 'Strained Yogurt + Raw Almonds + Blueberries',
    portionLabel: '200 g yogurt + 15 g almonds',
    calories: 235,
    proteinG: 16,
    carbsG: 18,
    fatG: 11,
  },
  {
    id: 'preset_protein_banana',
    mealType: 'Ara Öğün',
    foodName: 'Whey Protein Shake + 1 Medium Banana',
    portionLabel: '1 scoop (30 g) + 1 banana',
    calories: 225,
    proteinG: 25,
    carbsG: 27,
    fatG: 2,
  },
];

export function getCommonFoodPresets(lang: string = 'tr'): FoodPreset[] {
  return lang.startsWith('en') ? COMMON_FOOD_PRESETS_EN : COMMON_FOOD_PRESETS;
}

export interface GoalNutritionTemplate {
  goal: GoalId;
  title: string;
  subtitle: string;
  macroFocus: string;
  hydrationRule: string;
  sampleMeals: AiNutritionMealSuggestion[];
}

export const GOAL_NUTRITION_TEMPLATES: Record<GoalId, GoalNutritionTemplate> = {
  baslangic: {
    goal: 'baslangic',
    title: 'Spora Yeni Başlayanlar İçin Dengeli Enerji',
    subtitle:
      'Adaptasyon döneminde kas onarımı ve gün içi enerji istikrarı için düzenli 3 ana + 1 ara öğün yapısı.',
    macroFocus: 'Yaklaşık %25-30 Protein · %45 Karbonhidrat · %25-30 Sağlıklı Yağ',
    hydrationRule:
      'Antrenman öncesi 300-400 ml ve gün içine yayılmış en az 2.25 - 2.75 L su tüketimi önerilir.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Lor Peynirli Yulaf Kasesi veya 2 Yumurta + Tam Buğday Ekmek',
        portionLabel: '1 kase / 2 dilim',
        description:
          'Güne kan şekerini dengede tutan kompleks karbonhidrat ve kaliteli proteinle başlangıç.',
        calories: 430,
        proteinG: 25,
        carbsG: 44,
        fatG: 15,
      },
      {
        mealType: 'Öğle',
        title: 'Izgara Tavuk Göğsü + Bulgur Pilavı + Yoğurt',
        portionLabel: '150 g tavuk + 150 g bulgur',
        description:
          'Egzersiz günlerinde glikojen depolarını destekleyen dengeli ana öğün.',
        calories: 540,
        proteinG: 42,
        carbsG: 56,
        fatG: 14,
      },
      {
        mealType: 'Ara Öğün',
        title: '1 Kase Süzme Yoğurt + 1 Muz + Tarçın',
        portionLabel: '180 g yoğurt + 1 muz',
        description: 'Antrenmandan 60-90 dk önce hafif sindirilebilir enerji desteği.',
        calories: 245,
        proteinG: 15,
        carbsG: 34,
        fatG: 5,
      },
      {
        mealType: 'Akşam',
        title: 'Zeytinyağlı Sebzeli Hindi Sote + Mevsim Salata',
        portionLabel: '160 g hindi + bol salata',
        description: 'Gece boyu toparlanmayı destekleyen hafif ve lifçe zengin akşam öğünü.',
        calories: 440,
        proteinG: 38,
        carbsG: 28,
        fatG: 18,
      },
    ],
  },
  'kilo-verme': {
    goal: 'kilo-verme',
    title: 'Yağ Yakımı ve Yüksek Tokluk Odaklı Düzen',
    subtitle:
      'Kas kütlesini korurken kontrollü kalori açığı oluşturmak için yüksek lif ve protein yoğunluklu menü.',
    macroFocus: 'Yüksek Protein (~1.8 g/kg) · Lifli Sebzeler · Kontrollü Yağ',
    hydrationRule:
      'Öğünlerden 15 dk önce 1 bardak su içmek tokluk hissini artırır; günlük 2.5 - 3.25 L hedeflenir.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Sebzeli 3 Yumurta Beyazı + 1 Tam Yumurta Omlet + Yeşillik',
        portionLabel: '1 büyük porsiyon + 1 dilim tam buğday',
        description: 'Düşük kaloriyle yüksek protein ve uzun süreli tokluk sağlar.',
        calories: 340,
        proteinG: 28,
        carbsG: 22,
        fatG: 14,
      },
      {
        mealType: 'Öğle',
        title: 'Ton Balıklı Kinoa ve Roka Salatası',
        portionLabel: '160 g ton balığı + 80 g haşlanmış kinoa',
        description: 'Omega-3 ve lif içeriği yüksek, düşük glisemik yüklü öğün.',
        calories: 410,
        proteinG: 38,
        carbsG: 28,
        fatG: 14,
      },
      {
        mealType: 'Ara Öğün',
        title: '1 Bardak Kefir + 10 Adet Çiğ Badem + Yeşil Elma',
        portionLabel: '250 ml kefir + 12 g badem',
        description: 'Tatlı krizlerini önleyen probiyotik ve sağlıklı yağ kombinasyonu.',
        calories: 220,
        proteinG: 11,
        carbsG: 24,
        fatG: 9,
      },
      {
        mealType: 'Akşam',
        title: 'Izgara Tavuk / Balık + Buharda Brokoli ve Kabak',
        portionLabel: '180 g protein + 250 g sebze',
        description: 'Akşam saatlerinde düşük karbonhidrat ve yüksek hacimli tokluk.',
        calories: 380,
        proteinG: 42,
        carbsG: 18,
        fatG: 13,
      },
    ],
  },
  'kas-gelistirme': {
    goal: 'kas-gelistirme',
    title: 'Hipertrofi ve Yüksek Performans Beslenmesi',
    subtitle:
      'Ağırlık antrenmanlarında maksimum güç üretimi ve kas onarımı için kontrollü kalori fazlası ve yüksek protein.',
    macroFocus: 'Protein (~2.0 g/kg) · Yüksek Kompleks Karbonhidrat · Dengeli Yağ',
    hydrationRule:
      'Kas performansı ve kreatin/amino asit taşınımı için antrenman içi dahil günde 3.0 - 3.75 L su.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Yulaflı Muzlu Pankek + Fıstık Ezmesi + 2 Haşlanmış Yumurta',
        portionLabel: '75 g yulaf + 20 g fıstık ezmesi + 2 yumurta',
        description: 'Yoğun ağırlık antrenmanı öncesi güçlü glikojen ve amino asit desteği.',
        calories: 620,
        proteinG: 34,
        carbsG: 68,
        fatG: 22,
      },
      {
        mealType: 'Öğle',
        title: '200 g Izgara Tavuk Göğsü + 250 g Pirinç Pilavı + Salata',
        portionLabel: 'Büyük sporcu tabağı',
        description: 'Hipertrofi için yüksek kaliteli tam protein ve hızlı sindirilen karbonhidrat.',
        calories: 680,
        proteinG: 54,
        carbsG: 86,
        fatG: 11,
      },
      {
        mealType: 'Ara Öğün',
        title: 'Whey Protein Shake + 1 Büyük Muz + 30 g Yulaf',
        portionLabel: '1 shaker karışım',
        description: 'Antrenman sonrası ilk 60 dakikada hızlı toparlanma desteği.',
        calories: 350,
        proteinG: 30,
        carbsG: 48,
        fatG: 4,
      },
      {
        mealType: 'Akşam',
        title: 'Izgara Yağsız Dana Biftek / Köfte + Fırın Patates',
        portionLabel: '200 g et + 220 g patates',
        description: 'Doğal kreatin, demir ve çinko açısından zengin akşam toparlanma öğünü.',
        calories: 650,
        proteinG: 48,
        carbsG: 54,
        fatG: 24,
      },
    ],
  },
  'form-koruma': {
    goal: 'form-koruma',
    title: 'Form Koruma ve Sürdürülebilir Zindelik',
    subtitle:
      'Mevcut kas-yağ oranını koruyarak gün boyu zinde kalmayı sağlayan esnek ve renkli Akdeniz tipi düzen.',
    macroFocus: 'Dengeli Protein (~1.6 g/kg) · Tam Tahıllar · Zeytinyağı ve Kuruyemişler',
    hydrationRule:
      'Sabah uyanınca 300 ml su ile başlayıp gün boyu saat başı 1 bardak düzeniyle 2.5 - 3.0 L su.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Avokado / Zeytinyağlı Tam Buğday Tost + 2 Haşlanmış Yumurta',
        portionLabel: '2 dilim ekmek + 2 yumurta',
        description: 'Gün boyu odak ve dengeli enerji sağlayan Akdeniz kahvaltısı.',
        calories: 470,
        proteinG: 24,
        carbsG: 36,
        fatG: 24,
      },
      {
        mealType: 'Öğle',
        title: 'Mercimek Çorbası + Izgara Tavuklu / Nohutlu Mevsim Salata',
        portionLabel: '1 kase çorba + 150 g proteinli salata',
        description: 'Bitkisel ve hayvansal protein dengesiyle hafif, besleyici öğle öğünü.',
        calories: 520,
        proteinG: 38,
        carbsG: 50,
        fatG: 16,
      },
      {
        mealType: 'Ara Öğün',
        title: '1 Avuç Çiğ Ceviz / Badem + 1 Porsiyon Mevsim Meyvesi',
        portionLabel: '20 g kuruyemiş + 1 meyve',
        description: 'Mikro besin ve sağlıklı yağ desteği.',
        calories: 215,
        proteinG: 5,
        carbsG: 20,
        fatG: 13,
      },
      {
        mealType: 'Akşam',
        title: 'Fırın Somon / Levrek + Fırın Sebze + 1 Dilim Ekşi Mayalı Ekmek',
        portionLabel: '170 g balık + 200 g sebze',
        description: 'Eklem ve kalp dostu omega-3 yağ asitleriyle zengin akşam yemeği.',
        calories: 530,
        proteinG: 38,
        carbsG: 34,
        fatG: 25,
      },
    ],
  },
};

const GOAL_NUTRITION_TEMPLATES_EN: Record<GoalId, GoalNutritionTemplate> = {
  baslangic: {
    goal: 'baslangic',
    title: 'Balanced Energy for Training Beginners',
    subtitle:
      'A structured 3 main meals + 1 snack plan for muscle recovery and steady daily energy during your adaptation phase.',
    macroFocus: 'Approx. 25–30% Protein · 45% Carbs · 25–30% Healthy Fats',
    hydrationRule:
      'Aim for 300–400 ml water before workouts and at least 2.25–2.75 L spread throughout the day.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Curd Cheese Oatmeal Bowl or 2 Eggs + Whole-Wheat Bread',
        portionLabel: '1 bowl / 2 slices',
        description:
          'Starts your day with complex carbohydrates and quality protein for stable blood sugar.',
        calories: 430,
        proteinG: 25,
        carbsG: 44,
        fatG: 15,
      },
      {
        mealType: 'Öğle',
        title: 'Grilled Chicken Breast + Bulgur Pilaf + Yogurt',
        portionLabel: '150 g chicken + 150 g bulgur',
        description:
          'Balanced main meal supporting glycogen replenishment on training days.',
        calories: 540,
        proteinG: 42,
        carbsG: 56,
        fatG: 14,
      },
      {
        mealType: 'Ara Öğün',
        title: '1 Bowl Strained Yogurt + 1 Banana + Cinnamon',
        portionLabel: '180 g yogurt + 1 banana',
        description: 'Light, easily digestible energy boost 60–90 min before training.',
        calories: 245,
        proteinG: 15,
        carbsG: 34,
        fatG: 5,
      },
      {
        mealType: 'Akşam',
        title: 'Olive Oil Turkey & Vegetable Sauté + Seasonal Salad',
        portionLabel: '160 g turkey + generous salad',
        description: 'Light, fiber-rich evening meal supporting overnight recovery.',
        calories: 440,
        proteinG: 38,
        carbsG: 28,
        fatG: 18,
      },
    ],
  },
  'kilo-verme': {
    goal: 'kilo-verme',
    title: 'Fat Loss & High-Satiety Structure',
    subtitle:
      'High-fiber and protein-dense menu designed to maintain lean muscle while sustaining a controlled calorie deficit.',
    macroFocus: 'High Protein (~1.8 g/kg) · Fibrous Veggies · Controlled Fats',
    hydrationRule:
      'Drinking 1 glass of water 15 min before meals boosts fullness; aim for 2.5–3.25 L daily.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Veggie Omelette (3 Egg Whites + 1 Whole Egg) + Greens',
        portionLabel: '1 large serving + 1 slice whole-wheat',
        description: 'Provides high protein and lasting fullness with fewer calories.',
        calories: 340,
        proteinG: 28,
        carbsG: 22,
        fatG: 14,
      },
      {
        mealType: 'Öğle',
        title: 'Tuna, Quinoa & Arugula Salad',
        portionLabel: '160 g tuna + 80 g cooked quinoa',
        description: 'Rich in omega-3s and fiber with a low glycemic load.',
        calories: 410,
        proteinG: 38,
        carbsG: 28,
        fatG: 14,
      },
      {
        mealType: 'Ara Öğün',
        title: '1 Glass Kefir + 10 Raw Almonds + Green Apple',
        portionLabel: '250 ml kefir + 12 g almonds',
        description: 'Probiotic and healthy-fat combo to curb sweet cravings.',
        calories: 220,
        proteinG: 11,
        carbsG: 24,
        fatG: 9,
      },
      {
        mealType: 'Akşam',
        title: 'Grilled Chicken / Fish + Steamed Broccoli & Zucchini',
        portionLabel: '180 g protein + 250 g veggies',
        description: 'Low-carb, high-volume evening meal for strong satiety.',
        calories: 380,
        proteinG: 42,
        carbsG: 18,
        fatG: 13,
      },
    ],
  },
  'kas-gelistirme': {
    goal: 'kas-gelistirme',
    title: 'Hypertrophy & High-Performance Nutrition',
    subtitle:
      'Controlled calorie surplus and high protein intake for peak strength output and muscle repair during resistance training.',
    macroFocus: 'Protein (~2.0 g/kg) · High Complex Carbs · Balanced Fats',
    hydrationRule:
      'Aim for 3.0–3.75 L water daily (including intra-workout) for strength output and nutrient transport.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Oat Banana Pancakes + Peanut Butter + 2 Boiled Eggs',
        portionLabel: '75 g oats + 20 g peanut butter + 2 eggs',
        description: 'Strong glycogen and amino acid fuel ahead of heavy lifting.',
        calories: 620,
        proteinG: 34,
        carbsG: 68,
        fatG: 22,
      },
      {
        mealType: 'Öğle',
        title: '200 g Grilled Chicken Breast + 250 g Rice + Salad',
        portionLabel: 'Large athlete plate',
        description: 'High-quality complete protein and fast-digesting carbs for hypertrophy.',
        calories: 680,
        proteinG: 54,
        carbsG: 86,
        fatG: 11,
      },
      {
        mealType: 'Ara Öğün',
        title: 'Whey Protein Shake + 1 Large Banana + 30 g Oats',
        portionLabel: '1 shaker blend',
        description: 'Rapid post-workout recovery support within 60 minutes.',
        calories: 350,
        proteinG: 30,
        carbsG: 48,
        fatG: 4,
      },
      {
        mealType: 'Akşam',
        title: 'Grilled Lean Beef Steak / Meatballs + Baked Potatoes',
        portionLabel: '200 g beef + 220 g potatoes',
        description: 'Recovery dinner naturally rich in creatine, iron, and zinc.',
        calories: 650,
        proteinG: 48,
        carbsG: 54,
        fatG: 24,
      },
    ],
  },
  'form-koruma': {
    goal: 'form-koruma',
    title: 'Maintenance & Sustainable Vitality',
    subtitle:
      'Flexible, colorful Mediterranean-style routine to preserve muscle-to-fat balance and stay energized all day.',
    macroFocus: 'Balanced Protein (~1.6 g/kg) · Whole Grains · Olive Oil & Nuts',
    hydrationRule:
      'Start with 300 ml water upon waking and sip 1 glass per hour to reach 2.5–3.0 L daily.',
    sampleMeals: [
      {
        mealType: 'Kahvaltı',
        title: 'Avocado & Olive Oil Whole-Wheat Toast + 2 Boiled Eggs',
        portionLabel: '2 slices bread + 2 eggs',
        description: 'Mediterranean breakfast providing steady focus and energy.',
        calories: 470,
        proteinG: 24,
        carbsG: 36,
        fatG: 24,
      },
      {
        mealType: 'Öğle',
        title: 'Lentil Soup + Grilled Chicken / Chickpea Seasonal Salad',
        portionLabel: '1 bowl soup + 150 g protein salad',
        description: 'Light, nourishing lunch balancing plant and animal proteins.',
        calories: 520,
        proteinG: 38,
        carbsG: 50,
        fatG: 16,
      },
      {
        mealType: 'Ara Öğün',
        title: '1 Handful Raw Walnuts / Almonds + 1 Seasonal Fruit',
        portionLabel: '20 g nuts + 1 fruit',
        description: 'Micronutrient and healthy-fat boost.',
        calories: 215,
        proteinG: 5,
        carbsG: 20,
        fatG: 13,
      },
      {
        mealType: 'Akşam',
        title: 'Baked Salmon / Sea Bass + Roasted Veggies + Sourdough Slice',
        portionLabel: '170 g fish + 200 g veggies',
        description: 'Dinner rich in heart- and joint-friendly omega-3 fatty acids.',
        calories: 530,
        proteinG: 38,
        carbsG: 34,
        fatG: 25,
      },
    ],
  },
};

export function getGoalNutritionTemplate(
  goal: GoalId,
  lang: string = 'tr'
): GoalNutritionTemplate {
  const dict = lang.startsWith('en')
    ? GOAL_NUTRITION_TEMPLATES_EN
    : GOAL_NUTRITION_TEMPLATES;
  return dict[goal] || dict.baslangic;
}

export interface DailyNutritionTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  mealCount: number;
}

export function sumDailyMeals(meals: MealLogDoc[]): DailyNutritionTotals {
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  for (const meal of meals) {
    calories += Number(meal.calories) || 0;
    proteinG += Number(meal.proteinG) || 0;
    carbsG += Number(meal.carbsG) || 0;
    fatG += Number(meal.fatG) || 0;
  }

  return {
    calories: Math.round(calories),
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatG),
    mealCount: meals.length,
  };
}

export interface WeeklyNutritionDay {
  dateStr: string;
  shortDayLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  mealCount: number;
  onCalorieTarget: boolean;
}

export interface WeeklyNutritionSummary {
  days: WeeklyNutritionDay[];
  loggedDaysCount: number;
  onTargetDaysCount: number;
  avgCalories: number;
  avgProteinG: number;
  avgCarbsG: number;
  avgFatG: number;
  avgWaterMl: number;
  totalWaterMl: number;
}

const SHORT_WEEKDAYS_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const SHORT_WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getLocalizedShortDayLabel(
  dateStr: string,
  locale: string = 'tr-TR'
): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekdays = locale.startsWith('en') ? SHORT_WEEKDAYS_EN : SHORT_WEEKDAYS_TR;
  const dayName = weekdays[dt.getUTCDay()] || '';
  return `${dayName} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

function getShortDayLabel(dateStr: string): string {
  return getLocalizedShortDayLabel(dateStr, 'tr-TR');
}

export function buildWeeklyNutritionSummary(
  mealLogs: MealLogDoc[],
  waterLogs: WaterLogDoc[],
  dailyCalorieTarget: number,
  endDateStr: string = getTurkeyDateStr()
): WeeklyNutritionSummary {
  const waterByDate = new Map<string, number>();
  for (const w of waterLogs) {
    waterByDate.set(w.date, Number(w.amountMl) || 0);
  }

  const mealsByDate = new Map<string, MealLogDoc[]>();
  for (const m of mealLogs) {
    const existing = mealsByDate.get(m.loggedDate) || [];
    existing.push(m);
    mealsByDate.set(m.loggedDate, existing);
  }

  const days: WeeklyNutritionDay[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateStr = addDaysToDateStr(endDateStr, offset);
    const dayMeals = mealsByDate.get(dateStr) || [];
    const totals = sumDailyMeals(dayMeals);
    const waterMl = waterByDate.get(dateStr) || 0;
    const tolerance = Math.max(150, Math.round(dailyCalorieTarget * 0.15));
    const onCalorieTarget =
      totals.mealCount > 0 &&
      Math.abs(totals.calories - dailyCalorieTarget) <= tolerance;

    days.push({
      dateStr,
      shortDayLabel: getShortDayLabel(dateStr),
      calories: totals.calories,
      proteinG: totals.proteinG,
      carbsG: totals.carbsG,
      fatG: totals.fatG,
      waterMl,
      mealCount: totals.mealCount,
      onCalorieTarget,
    });
  }

  const activeCalDays = days.filter((d) => d.mealCount > 0);
  const loggedDaysCount = activeCalDays.length;
  const onTargetDaysCount = days.filter((d) => d.onCalorieTarget).length;

  const divisor = Math.max(1, loggedDaysCount);
  const avgCalories =
    loggedDaysCount > 0
      ? Math.round(activeCalDays.reduce((s, d) => s + d.calories, 0) / divisor)
      : 0;
  const avgProteinG =
    loggedDaysCount > 0
      ? Math.round(activeCalDays.reduce((s, d) => s + d.proteinG, 0) / divisor)
      : 0;
  const avgCarbsG =
    loggedDaysCount > 0
      ? Math.round(activeCalDays.reduce((s, d) => s + d.carbsG, 0) / divisor)
      : 0;
  const avgFatG =
    loggedDaysCount > 0
      ? Math.round(activeCalDays.reduce((s, d) => s + d.fatG, 0) / divisor)
      : 0;

  const totalWaterMl = days.reduce((s, d) => s + d.waterMl, 0);
  const activeWaterDays = days.filter((d) => d.waterMl > 0).length;
  const avgWaterMl =
    activeWaterDays > 0 ? Math.round(totalWaterMl / activeWaterDays) : 0;

  return {
    days,
    loggedDaysCount,
    onTargetDaysCount,
    avgCalories,
    avgProteinG,
    avgCarbsG,
    avgFatG,
    avgWaterMl,
    totalWaterMl,
  };
}

export type AiNutritionQuotaResponse = DailyQuota;
