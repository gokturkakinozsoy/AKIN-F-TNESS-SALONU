import type { AddMealLogInput } from '../hooks/useNutritionData';
import type { MealType } from '../types/fitness';

export type BarcodeProductSource = 'openfoodfacts' | 'catalog' | 'custom';

export interface BarcodeNutritionProduct {
  barcode: string;
  productName: string;
  brand?: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  servingSizeGrams: number;
  servingLabel: string;
  source: BarcodeProductSource;
  imageUrl?: string;
}

export interface BarcodeLookupResult {
  found: boolean;
  barcode: string;
  product?: BarcodeNutritionProduct;
  fromCache?: boolean;
  errorMessage?: string;
}

export interface ScaledBarcodeMealValues {
  grams: number;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const RECENT_STORAGE_PREFIX = 'akin_barcode_recent_v1_';
const CUSTOM_STORAGE_PREFIX = 'akin_barcode_custom_v1_';
const MAX_RECENT_ITEMS = 8;

export const CURATED_BARCODE_CATALOG: BarcodeNutritionProduct[] = [
  {
    barcode: '8690504065104',
    productName: 'Yüksek Proteinli Kakaolu Süt (330 ml)',
    brand: 'Sporcu Süt Ürünleri',
    caloriesPer100g: 62,
    proteinPer100g: 9.1,
    carbsPer100g: 4.9,
    fatPer100g: 0.6,
    servingSizeGrams: 330,
    servingLabel: '1 şişe (330 ml)',
    source: 'catalog',
  },
  {
    barcode: '8690565001127',
    productName: 'Tam Tahıllı İnce Öğütülmüş Yulaf Ezmesi',
    brand: 'Tahıl & Fitness',
    caloriesPer100g: 372,
    proteinPer100g: 13.5,
    carbsPer100g: 60.2,
    fatPer100g: 7.0,
    servingSizeGrams: 50,
    servingLabel: '1 porsiyon (50 g)',
    source: 'catalog',
  },
  {
    barcode: '8690632018508',
    productName: 'Zeytinyağlı Light Ton Balığı (Süzülmüş)',
    brand: 'Deniz Mahsulleri',
    caloriesPer100g: 178,
    proteinPer100g: 25.4,
    carbsPer100g: 0,
    fatPer100g: 8.5,
    servingSizeGrams: 104,
    servingLabel: '1 kutu süzme (104 g)',
    source: 'catalog',
  },
  {
    barcode: '8690572025017',
    productName: 'Süzme Yoğurt (Yarım Yağlı)',
    brand: 'Mandıra Seçkisi',
    caloriesPer100g: 98,
    proteinPer100g: 7.5,
    carbsPer100g: 4.8,
    fatPer100g: 5.2,
    servingSizeGrams: 200,
    servingLabel: '1 kase (200 g)',
    source: 'catalog',
  },
  {
    barcode: '8690605031121',
    productName: 'Bitter Çikolatalı Whey Protein Bar',
    brand: 'Sporcu Atıştırmalık',
    caloriesPer100g: 365,
    proteinPer100g: 33.3,
    carbsPer100g: 31.0,
    fatPer100g: 11.2,
    servingSizeGrams: 60,
    servingLabel: '1 bar (60 g)',
    source: 'catalog',
  },
  {
    barcode: '8690767110025',
    productName: 'Şekersiz Doğal Yer Fıstığı Ezmesi (%100)',
    brand: 'Doğal Kuruyemiş',
    caloriesPer100g: 598,
    proteinPer100g: 26.0,
    carbsPer100g: 14.0,
    fatPer100g: 49.0,
    servingSizeGrams: 20,
    servingLabel: '1 yemek kaşığı (20 g)',
    source: 'catalog',
  },
];

/**
 * Doğrudan rakam dizisinden, QR JSON/etiket verisinden veya ürün URL'sinden
 * geçerli 8-14 haneli ürün barkodunu (EAN-8, UPC-A/E, EAN-13, ITF-14) ayıklar.
 */
export function normalizeBarcodeDigits(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const compactDigits = trimmed.replace(/[\s-]/g, '');
  if (/^\d{8,14}$/.test(compactDigits)) {
    return compactDigits;
  }

  const barcodeParamMatch = trimmed.match(
    /(?:barcode|ean|upc|code)[=:/"\s]+(\d{8,14})/i
  );
  if (barcodeParamMatch?.[1]) {
    return barcodeParamMatch[1];
  }

  const embeddedDigits = trimmed.match(/\b(\d{8,14})\b/);
  if (embeddedDigits?.[1]) {
    return embeddedDigits[1];
  }

  return null;
}

export function computeScaledMacros(
  product: BarcodeNutritionProduct,
  gramsInput: number
): ScaledBarcodeMealValues {
  const safeGrams = Math.min(2000, Math.max(1, Math.round(Number(gramsInput) || 100)));
  const factor = safeGrams / 100;

  const calories = Math.min(
    5000,
    Math.max(1, Math.round(product.caloriesPer100g * factor))
  );
  const proteinG = Math.min(
    500,
    Math.max(0, Math.round(product.proteinPer100g * factor))
  );
  const carbsG = Math.min(
    800,
    Math.max(0, Math.round(product.carbsPer100g * factor))
  );
  const fatG = Math.min(
    400,
    Math.max(0, Math.round(product.fatPer100g * factor))
  );

  const isExactServing =
    product.servingSizeGrams > 0 &&
    safeGrams === Math.round(product.servingSizeGrams) &&
    product.servingLabel &&
    product.servingLabel !== `${safeGrams} g`;

  const portionLabel = (
    isExactServing ? product.servingLabel : `${safeGrams} g`
  ).slice(0, 80);

  return {
    grams: safeGrams,
    portionLabel,
    calories,
    proteinG,
    carbsG,
    fatG,
  };
}

export function buildMealInputFromBarcodeProduct(
  product: BarcodeNutritionProduct,
  grams: number,
  mealType: MealType,
  loggedDate: string
): AddMealLogInput {
  const scaled = computeScaledMacros(product, grams);
  const fullFoodName = product.brand
    ? `${product.productName} (${product.brand})`
    : product.productName;
  const noteText = `Barkod: ${product.barcode}${
    product.brand ? ` · ${product.brand}` : ''
  }`;

  return {
    mealType,
    foodName: fullFoodName.trim().slice(0, 120),
    portionLabel: scaled.portionLabel,
    calories: scaled.calories,
    proteinG: scaled.proteinG,
    carbsG: scaled.carbsG,
    fatG: scaled.fatG,
    loggedDate,
    notes: noteText.slice(0, 240),
  };
}

function readLocalProductList(storageKey: string): BarcodeNutritionProduct[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed.filter(
          (item) =>
            item &&
            typeof item.barcode === 'string' &&
            typeof item.productName === 'string'
        ) as BarcodeNutritionProduct[])
      : [];
  } catch {
    return [];
  }
}

function writeLocalProductList(
  storageKey: string,
  items: BarcodeNutritionProduct[]
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // localStorage dolu veya kapalıysa sessizce devam et
  }
}

export function getRecentBarcodeProducts(uid: string): BarcodeNutritionProduct[] {
  return readLocalProductList(`${RECENT_STORAGE_PREFIX}${uid || 'anon'}`);
}

export function saveRecentBarcodeProduct(
  uid: string,
  product: BarcodeNutritionProduct
): BarcodeNutritionProduct[] {
  const key = `${RECENT_STORAGE_PREFIX}${uid || 'anon'}`;
  const existing = readLocalProductList(key).filter(
    (item) => item.barcode !== product.barcode
  );
  const next = [product, ...existing].slice(0, MAX_RECENT_ITEMS);
  writeLocalProductList(key, next);
  return next;
}

export function getCustomBarcodeProducts(uid: string): BarcodeNutritionProduct[] {
  return readLocalProductList(`${CUSTOM_STORAGE_PREFIX}${uid || 'anon'}`);
}

export function saveCustomBarcodeProduct(
  uid: string,
  product: BarcodeNutritionProduct
): BarcodeNutritionProduct[] {
  const key = `${CUSTOM_STORAGE_PREFIX}${uid || 'anon'}`;
  const normalized: BarcodeNutritionProduct = {
    ...product,
    source: 'custom',
  };
  const existing = readLocalProductList(key).filter(
    (item) => item.barcode !== normalized.barcode
  );
  const next = [normalized, ...existing].slice(0, 40);
  writeLocalProductList(key, next);
  saveRecentBarcodeProduct(uid, normalized);
  return next;
}

export async function lookupPackagedFoodByBarcode(
  rawInput: string,
  options: {
    uid: string;
    authToken?: string | null;
    signal?: AbortSignal;
  }
): Promise<BarcodeLookupResult> {
  const barcode = normalizeBarcodeDigits(rawInput);
  if (!barcode) {
    return {
      found: false,
      barcode: rawInput.trim(),
      errorMessage: 'Geçerli 8-14 haneli ürün barkodu bulunamadı.',
    };
  }

  // 1. Kullanıcının kendi kaydettiği özel barkodlu ürünler önceliklidir
  const customMatch = getCustomBarcodeProducts(options.uid).find(
    (item) => item.barcode === barcode
  );
  if (customMatch) {
    saveRecentBarcodeProduct(options.uid, customMatch);
    return { found: true, barcode, product: customMatch, fromCache: true };
  }

  // 2. Çevrimiçiyse ve oturum belirteci varsa OpenFoodFacts proxy endpoint'ini sorgula
  const isOnline =
    typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (isOnline && options.authToken) {
    try {
      const response = await fetch(
        `/api/nutrition/barcode?code=${encodeURIComponent(barcode)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${options.authToken}`,
          },
          signal: options.signal,
        }
      );

      if (response.ok) {
        const data = (await response.json()) as {
          found?: boolean;
          product?: BarcodeNutritionProduct;
        };
        if (data.found && data.product) {
          saveRecentBarcodeProduct(options.uid, data.product);
          return { found: true, barcode, product: data.product };
        }
      }
    } catch {
      // Ağ hatası veya timeout durumunda son tarananlar / yerel kataloğa düş
    }
  }

  // 3. Son taranan yerel önbellek
  const recentMatch = getRecentBarcodeProducts(options.uid).find(
    (item) => item.barcode === barcode
  );
  if (recentMatch) {
    return { found: true, barcode, product: recentMatch, fromCache: true };
  }

  // 4. Sık kullanılan paketli sporcu ürünleri yerel yedek kataloğu
  const catalogMatch = CURATED_BARCODE_CATALOG.find(
    (item) => item.barcode === barcode
  );
  if (catalogMatch) {
    saveRecentBarcodeProduct(options.uid, catalogMatch);
    return { found: true, barcode, product: catalogMatch, fromCache: true };
  }

  return {
    found: false,
    barcode,
  };
}
