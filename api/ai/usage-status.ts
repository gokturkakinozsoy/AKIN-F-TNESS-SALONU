import {
  applyCorsHeaders,
  checkIpBurstLimit,
  getTodayString,
  getUserAiUsageStatus,
  verifyFirebaseAuthUser,
} from '../_lib/aiHelpers';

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
      error: `Çok fazla istek gönderildi. Lütfen ${ipCheck.retryAfterSec ?? 15} saniye sonra tekrar deneyin.`,
      code: 'IP_RATE_LIMIT_EXCEEDED',
    });
  }

  const authUser = await verifyFirebaseAuthUser(req);
  if (!authUser) {
    return res.status(401).json({
      error: 'Yapay zekâ özelliğini kullanabilmek için lütfen giriş yapın.',
      requiresAuth: true,
    });
  }

  try {
    const todayStr = getTodayString();
    const status = await getUserAiUsageStatus(authUser.uid, todayStr, authUser.token);
    return res.status(200).json(status);
  } catch (err) {
    console.error('API /api/ai/usage-status error:', err);
    return res.status(503).json({
      error: 'Kullanım kotası şu anda doğrulanamıyor. Lütfen kısa süre sonra tekrar deneyin.',
    });
  }
}
