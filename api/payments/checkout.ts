import {
  applyCorsHeaders,
  checkIpBurstLimit,
  verifyFirebaseAuthUser,
} from '../_lib/aiHelpers';
import { PaymentCheckoutSchema } from '../../shared/schemas/workoutSchemas';
import {
  createIyzicoCheckoutForm,
  createStripeCheckoutSession,
  resolveAuthoritativePaymentItem,
  resolveSafeAppOrigin,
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
      error: `Çok fazla ödeme isteği gönderildi. Lütfen ${ipLimit.retryAfterSec ?? 60} saniye sonra tekrar deneyin.`,
    });
    return;
  }

  const authUser = await verifyFirebaseAuthUser(req);
  if (!authUser) {
    res.status(401).json({ error: 'Ödeme başlatmak için oturum doğrulaması gereklidir.' });
    return;
  }

  const parsed = PaymentCheckoutSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Geçersiz ödeme oturumu isteği.',
    });
    return;
  }

  const payload = parsed.data;
  const authItem = await resolveAuthoritativePaymentItem({
    authUser,
    purpose: payload.purpose,
    packageId: payload.packageId,
    pendingPaymentId: payload.pendingPaymentId,
  });

  if (!authItem.ok) {
    res.status(authItem.status).json({ error: authItem.error });
    return;
  }

  const origin = resolveSafeAppOrigin(req);

  try {
    if (payload.provider === 'stripe') {
      const session = await createStripeCheckoutSession({
        authUser,
        item: authItem.item,
        origin,
      });
      res.status(200).json({
        mode: 'redirect',
        provider: 'stripe',
        sessionId: session.sessionId,
        checkoutUrl: session.checkoutUrl,
        amountTry: authItem.item.amountTry,
      });
      return;
    }

    const rawForwarded = req.headers?.['x-forwarded-for'];
    const clientIp =
      (typeof rawForwarded === 'string' && rawForwarded.split(',')[0]?.trim()) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';

    const form = await createIyzicoCheckoutForm({
      authUser,
      item: authItem.item,
      origin,
      clientIp,
    });
    res.status(200).json({
      mode: 'redirect',
      provider: 'iyzico',
      token: form.token,
      checkoutUrl: form.checkoutUrl,
      amountTry: authItem.item.amountTry,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message === 'STRIPE_NOT_CONFIGURED' || message === 'IYZICO_NOT_CONFIGURED') {
      res.status(503).json({
        configured: false,
        provider: payload.provider,
        error:
          payload.provider === 'stripe'
            ? 'Stripe Sanal POS anahtarı (STRIPE_SECRET_KEY) sunucuda tanımlı değil. Çevrimiçi kart ödemesi için ortam değişkenlerini ekleyin veya Havale/EFT ile devam edin.'
            : 'iyzico Sanal POS anahtarları (IYZICO_API_KEY, IYZICO_SECRET_KEY) sunucuda tanımlı değil. Çevrimiçi kart ödemesi için ortam değişkenlerini ekleyin veya Havale/EFT ile devam edin.',
      });
      return;
    }

    res.status(502).json({
      error: message || 'Ödeme sağlayıcısı ile bağlantı kurulurken hata oluştu.',
    });
  }
}
