import {
  applyCorsHeaders,
  checkIpBurstLimit,
  verifyFirebaseAuthUser,
} from '../_lib/aiHelpers';
import { PaymentVerifySchema } from '../../shared/schemas/workoutSchemas';
import {
  retrieveAndVerifyIyzicoToken,
  retrieveAndVerifyStripeSession,
} from '../_lib/paymentGateways';

export default async function handler(req: any, res: any) {
  if (!applyCorsHeaders(req, res, 'POST, OPTIONS')) {
    return;
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Yalnızca POST istekleri kabul edilir.' });
    return;
  }

  const ipLimit = await checkIpBurstLimit(req);
  if (!ipLimit.allowed) {
    res.status(429).json({
      error: `Çok fazla doğrulama isteği. Lütfen ${ipLimit.retryAfterSec ?? 60} saniye sonra tekrar deneyin.`,
    });
    return;
  }

  const authUser = await verifyFirebaseAuthUser(req);
  if (!authUser) {
    res.status(401).json({ error: 'Ödeme doğrulaması için oturum açmalısınız.' });
    return;
  }

  const parsed = PaymentVerifySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Geçersiz doğrulama isteği.',
    });
    return;
  }

  const payload = parsed.data;

  try {
    if (payload.provider === 'stripe') {
      if (!payload.sessionId) {
        res.status(400).json({ error: 'Stripe oturum kimliği (sessionId) gereklidir.' });
        return;
      }
      const verified = await retrieveAndVerifyStripeSession({
        sessionId: payload.sessionId,
        expectedUserId: authUser.uid,
      });
      res.status(200).json(verified);
      return;
    }

    if (!payload.token) {
      res.status(400).json({ error: 'iyzico işlem belirteci (token) gereklidir.' });
      return;
    }
    const verified = await retrieveAndVerifyIyzicoToken({
      token: payload.token,
      expectedUserId: authUser.uid,
    });
    res.status(200).json(verified);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'STRIPE_OWNERSHIP_MISMATCH' || msg === 'IYZICO_OWNERSHIP_MISMATCH') {
      res.status(403).json({
        error: 'Bu ödeme oturumu oturumdaki kullanıcı hesabına ait değil.',
      });
      return;
    }
    if (msg === 'STRIPE_NOT_CONFIGURED' || msg === 'IYZICO_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'Ödeme sağlayıcısı anahtarları sunucuda yapılandırılmamış.',
      });
      return;
    }
    res.status(400).json({
      error: msg || 'Ödeme doğrulanamadı.',
    });
  }
}
