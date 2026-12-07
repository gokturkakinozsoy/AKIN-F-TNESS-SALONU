import { verifyStripeWebhookSignature } from '../_lib/paymentGateways';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Yalnızca POST istekleri kabul edilir.' });
    return;
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET tanımlı değil.' });
    return;
  }

  const signature =
    (typeof req.headers?.['stripe-signature'] === 'string' &&
      req.headers['stripe-signature']) ||
    '';
  const rawBody =
    typeof req.rawBody === 'string'
      ? req.rawBody
      : typeof req.body === 'string'
      ? req.body
      : JSON.stringify(req.body ?? {});

  const valid = verifyStripeWebhookSignature({
    rawBody,
    signatureHeader: signature,
    webhookSecret,
  });

  if (!valid) {
    res.status(400).json({ error: 'Geçersiz Stripe webhook imzası.' });
    return;
  }

  const event = req.body as { type?: string; id?: string };
  res.status(200).json({
    received: true,
    eventType: event?.type || 'unknown',
  });
}
