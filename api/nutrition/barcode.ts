import {
  applyCorsHeaders,
  checkIpBurstLimit,
  verifyFirebaseAuthUser,
} from '../_lib/aiHelpers';
import { captureServerException } from '../_lib/sentry';

const BARCODE_REGEX = /^\d{8,14}$/;
const OPENFOODFACTS_BASE_URL = 'https://world.openfoodfacts.org/api/v2/product';

interface OpenFoodFactsNutriments {
  'energy-kcal_100g'?: number | string;
  'energy-kcal_serving'?: number | string;
  'energy-kcal'?: number | string;
  'energy_100g'?: number | string;
  proteins_100g?: number | string;
  proteins_serving?: number | string;
  carbohydrates_100g?: number | string;
  carbohydrates_serving?: number | string;
  fat_100g?: number | string;
  fat_serving?: number | string;
}

interface OpenFoodFactsProductPayload {
  code?: string;
  product_name?: string;
  product_name_tr?: string;
  product_name_en?: string;
  generic_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  image_small_url?: string;
  image_front_small_url?: string;
  nutriments?: OpenFoodFactsNutriments;
}

interface OpenFoodFactsResponse {
  status?: number;
  product?: OpenFoodFactsProductPayload;
}

function toSafeNumber(value: unknown, max: number): number | null {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(Math.min(max, num) * 10) / 10;
}

function toSafeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function toSafeHttpsImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith('https://')) return undefined;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

export default async function handler(req: any, res: any) {
  if (!applyCorsHeaders(req, res, 'GET, OPTIONS')) {
    return;
  }

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Yalnızca GET istekleri desteklenir.' });
  }

  const ipCheck = await checkIpBurstLimit(req);
  if (!ipCheck.allowed) {
    if (ipCheck.retryAfterSec) {
      res.setHeader('Retry-After', String(ipCheck.retryAfterSec));
    }
    return res.status(429).json({
      error: `Kısa sürede çok fazla barkod sorgusu yapıldı. Lütfen ${ipCheck.retryAfterSec ?? 15} saniye sonra tekrar deneyin.`,
      code: 'IP_RATE_LIMIT_EXCEEDED',
    });
  }

  try {
    const authUser = await verifyFirebaseAuthUser(req);
    if (!authUser) {
      return res.status(401).json({
        error: 'Barkod ile ürün aramak için lütfen önce üye girişi yapın.',
        requiresAuth: true,
      });
    }

    const rawCode =
      typeof req.query?.code === 'string'
        ? req.query.code.replace(/[\s-]/g, '').trim()
        : '';

    if (!BARCODE_REGEX.test(rawCode)) {
      return res.status(400).json({
        error: 'Geçerli bir paketli ürün barkodu girin (8-14 haneli rakam).',
        code: 'INVALID_BARCODE',
      });
    }

    const url = `${OPENFOODFACTS_BASE_URL}/${encodeURIComponent(
      rawCode
    )}.json?fields=code,product_name,product_name_tr,product_name_en,generic_name,brands,serving_size,serving_quantity,image_small_url,image_front_small_url,nutriments`;

    const upstreamRes = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'AkinFitnessGymApp/1.0 (+https://akinfitness.app)',
      },
      signal: AbortSignal.timeout(5500),
    });

    if (upstreamRes.status === 404) {
      return res.status(404).json({
        found: false,
        barcode: rawCode,
      });
    }

    if (!upstreamRes.ok) {
      return res.status(502).json({
        error: 'Ürün veritabanına şu anda ulaşılamıyor. Lütfen tekrar deneyin.',
        code: 'BARCODE_UPSTREAM_ERROR',
      });
    }

    const payload = (await upstreamRes.json()) as OpenFoodFactsResponse;
    if (payload.status !== 1 || !payload.product) {
      return res.status(404).json({
        found: false,
        barcode: rawCode,
      });
    }

    const p = payload.product;
    const nutriments = p.nutriments || {};

    const productName =
      toSafeText(p.product_name_tr, 100) ||
      toSafeText(p.product_name, 100) ||
      toSafeText(p.product_name_en, 100) ||
      toSafeText(p.generic_name, 100);

    if (!productName) {
      return res.status(404).json({
        found: false,
        barcode: rawCode,
      });
    }

    const brand = toSafeText(p.brands, 60);
    const servingQuantityRaw = Number(p.serving_quantity);
    const servingSizeGrams =
      Number.isFinite(servingQuantityRaw) &&
      servingQuantityRaw >= 1 &&
      servingQuantityRaw <= 2000
        ? Math.round(servingQuantityRaw)
        : 100;

    let kcal100 =
      toSafeNumber(nutriments['energy-kcal_100g'], 1200) ??
      toSafeNumber(nutriments['energy-kcal'], 1200);
    if (kcal100 === null) {
      const kj100 = toSafeNumber(nutriments['energy_100g'], 5000);
      if (kj100 !== null) {
        kcal100 = Math.round((kj100 / 4.184) * 10) / 10;
      }
    }

    const protein100 = toSafeNumber(nutriments.proteins_100g, 100) ?? 0;
    const carbs100 = toSafeNumber(nutriments.carbohydrates_100g, 100) ?? 0;
    const fat100 = toSafeNumber(nutriments.fat_100g, 100) ?? 0;

    // Eğer yalnızca porsiyon bazlı değer geldiyse 100g eşdeğerini hesapla
    if (kcal100 === null) {
      const kcalServing = toSafeNumber(nutriments['energy-kcal_serving'], 3000);
      if (kcalServing !== null && servingSizeGrams > 0) {
        kcal100 = Math.round((kcalServing / servingSizeGrams) * 100 * 10) / 10;
      }
    }

    if (kcal100 === null) {
      kcal100 = Math.round(protein100 * 4 + carbs100 * 4 + fat100 * 9);
    }

    const servingLabel =
      toSafeText(p.serving_size, 50) || `${servingSizeGrams} g`;
    const imageUrl =
      toSafeHttpsImageUrl(p.image_front_small_url) ||
      toSafeHttpsImageUrl(p.image_small_url);

    return res.status(200).json({
      found: true,
      product: {
        barcode: rawCode,
        productName,
        brand,
        caloriesPer100g: Math.max(0, Math.round(kcal100)),
        proteinPer100g: protein100,
        carbsPer100g: carbs100,
        fatPer100g: fat100,
        servingSizeGrams,
        servingLabel,
        source: 'openfoodfacts',
        ...(imageUrl ? { imageUrl } : {}),
      },
    });
  } catch (err) {
    await captureServerException(err, { endpoint: '/api/nutrition/barcode' });
    return res.status(502).json({
      error: 'Barkod sorgusu sırasında geçici bir bağlantı hatası oluştu.',
      code: 'BARCODE_LOOKUP_FAILED',
    });
  }
}
