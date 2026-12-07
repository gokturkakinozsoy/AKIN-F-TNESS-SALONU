import { resolveSafeAppOrigin } from '../_lib/paymentGateways';

export default async function handler(req: any, res: any) {
  const origin = resolveSafeAppOrigin(req);
  const rawToken =
    (typeof req.body?.token === 'string' && req.body.token) ||
    (typeof req.query?.token === 'string' && req.query.token) ||
    '';

  const cleanToken = rawToken.trim();
  if (!/^[a-zA-Z0-9_\-]{6,200}$/.test(cleanToken)) {
    res.redirect(303, `${origin}/uyelik?posStatus=cancelled&posProvider=iyzico`);
    return;
  }

  res.redirect(
    303,
    `${origin}/uyelik?posStatus=success&posProvider=iyzico&token=${encodeURIComponent(cleanToken)}`
  );
}
