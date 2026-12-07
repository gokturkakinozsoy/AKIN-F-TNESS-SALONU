import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { VerifiedAuthUser } from './aiHelpers';

export type SupportedPosProvider = 'stripe' | 'iyzico';
export type PaymentPurpose = 'membership' | 'aidat';
export type PackageTierId = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';

export interface PaymentGatewayCapabilities {
  stripeConfigured: boolean;
  iyzicoConfigured: boolean;
  iyzicoMode: 'sandbox' | 'live';
  activeProviders: SupportedPosProvider[];
}

export interface AuthoritativePaymentItem {
  purpose: PaymentPurpose;
  packageId: PackageTierId;
  packageName: string;
  durationMonths: 1 | 3 | 6 | 12;
  amountTry: number;
  pendingPaymentId?: string;
}

export interface VerifiedPosResult {
  verified: boolean;
  provider: SupportedPosProvider;
  providerTransactionId: string;
  receiptNumber: string;
  paidAmountTry: number;
  currency: 'TRY';
  purpose: PaymentPurpose;
  packageId: PackageTierId;
  pendingPaymentId?: string;
  cardLast4?: string;
  cardBrand?: string;
}

const DEFAULT_PACKAGE_CATALOG: Record<
  PackageTierId,
  { name: string; durationMonths: 1 | 3 | 6 | 12; priceTry: number }
> = {
  monthly: {
    name: 'Aylık Standart Üyelik',
    durationMonths: 1,
    priceTry: 1500,
  },
  quarterly: {
    name: '3 Aylık Gelişim Paketi',
    durationMonths: 3,
    priceTry: 3900,
  },
  semiannual: {
    name: '6 Aylık Dönüşüm Paketi',
    durationMonths: 6,
    priceTry: 7200,
  },
  yearly: {
    name: 'Yıllık Pro Üyelik',
    durationMonths: 12,
    priceTry: 12900,
  },
};

function getFirebaseProjectAndDb(): { projectId: string; databaseId: string } {
  let projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '';
  let databaseId =
    process.env.FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID || '';

  if (!projectId || !databaseId) {
    try {
      const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
          projectId?: string;
          firestoreDatabaseId?: string;
        };
        projectId = projectId || parsed.projectId || '';
        databaseId = databaseId || parsed.firestoreDatabaseId || '(default)';
      }
    } catch {
      // ignore missing file
    }
  }

  return {
    projectId,
    databaseId: databaseId || '(default)',
  };
}

function getFirestoreBaseUrl(): string {
  const { projectId, databaseId } = getFirebaseProjectAndDb();
  if (!projectId) return '';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;
}

export function resolveSafeIyzicoBaseUrl(): { url: string; mode: 'sandbox' | 'live' } {
  const raw = process.env.IYZICO_BASE_URL?.trim();
  const fallback = 'https://sandbox-api.iyzipay.com';
  if (!raw) return { url: fallback, mode: 'sandbox' };

  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'sandbox-api.iyzipay.com' ||
        parsed.hostname === 'api.iyzipay.com')
    ) {
      return {
        url: `${parsed.protocol}//${parsed.host}`,
        mode: parsed.hostname === 'api.iyzipay.com' ? 'live' : 'sandbox',
      };
    }
  } catch {
    // Fallback to sandbox if invalid URL
  }
  return { url: fallback, mode: 'sandbox' };
}

export function getPaymentGatewayCapabilities(): PaymentGatewayCapabilities {
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  const iyzicoConfigured = Boolean(
    process.env.IYZICO_API_KEY?.trim() && process.env.IYZICO_SECRET_KEY?.trim()
  );
  const { mode } = resolveSafeIyzicoBaseUrl();
  const activeProviders: SupportedPosProvider[] = [];
  if (iyzicoConfigured) activeProviders.push('iyzico');
  if (stripeConfigured) activeProviders.push('stripe');
  return {
    stripeConfigured,
    iyzicoConfigured,
    iyzicoMode: mode,
    activeProviders,
  };
}

/**
 * Aynı kaynak (same-origin) geri dönüş URL'si üretir; açık yönlendirmeyi (open redirect) engeller.
 */
export function resolveSafeAppOrigin(req: any): string {
  const configuredOrigin = process.env.APP_URL?.trim();
  const originHeader = typeof req?.headers?.origin === 'string' ? req.headers.origin.trim() : '';
  const forwardedProto =
    typeof req?.headers?.['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : '';
  const host =
    (typeof req?.headers?.['x-forwarded-host'] === 'string' &&
      req.headers['x-forwarded-host'].split(',')[0].trim()) ||
    (typeof req?.headers?.host === 'string' && req.headers.host.trim()) ||
    '';

  if (originHeader && host) {
    try {
      const parsed = new URL(originHeader);
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        parsed.host === host
      ) {
        return parsed.origin;
      }
    } catch {
      // ignore invalid origin header
    }
  }

  if (host && /^[a-zA-Z0-9.\-:]+$/.test(host)) {
    const isLocal =
      host.startsWith('127.0.0.1') ||
      host.startsWith('localhost') ||
      host.startsWith('0.0.0.0');
    const proto = forwardedProto === 'http' || forwardedProto === 'https'
      ? forwardedProto
      : isLocal
      ? 'http'
      : 'https';
    return `${proto}://${host}`;
  }

  if (configuredOrigin) {
    try {
      return new URL(configuredOrigin).origin;
    } catch {
      // ignore
    }
  }

  return 'http://127.0.0.1:3000';
}

function readFirestoreNum(field: { integerValue?: string; doubleValue?: number } | undefined): number {
  if (!field) return 0;
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  if (typeof field.integerValue === 'string') {
    const n = Number(field.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export async function resolveAuthoritativePaymentItem(params: {
  authUser: VerifiedAuthUser;
  purpose: PaymentPurpose;
  packageId: PackageTierId;
  pendingPaymentId?: string;
}): Promise<{ ok: true; item: AuthoritativePaymentItem } | { ok: false; status: number; error: string }> {
  const baseUrl = getFirestoreBaseUrl();

  if (params.purpose === 'aidat') {
    if (!params.pendingPaymentId) {
      return {
        ok: false,
        status: 400,
        error: 'Aidat ödemesi için bekleyen ödeme kimliği gereklidir.',
      };
    }

    if (!baseUrl) {
      return {
        ok: false,
        status: 500,
        error: 'Veritabanı yapılandırması doğrulanamadı.',
      };
    }

    const payRes = await fetch(
      `${baseUrl}/users/${encodeURIComponent(params.authUser.uid)}/payments/${encodeURIComponent(
        params.pendingPaymentId
      )}`,
      {
        headers: {
          Authorization: `Bearer ${params.authUser.token}`,
        },
      }
    );

    if (!payRes.ok) {
      return {
        ok: false,
        status: payRes.status === 404 ? 404 : 403,
        error: 'Bekleyen aidat kaydı bulunamadı veya erişim yetkiniz yok.',
      };
    }

    const docData = (await payRes.json()) as {
      fields?: {
        userId?: { stringValue?: string };
        packageId?: { stringValue?: string };
        packageName?: { stringValue?: string };
        durationMonths?: { integerValue?: string; doubleValue?: number };
        amountTry?: { integerValue?: string; doubleValue?: number };
        status?: { stringValue?: string };
      };
    };

    const fields = docData.fields;
    if (!fields || fields.userId?.stringValue !== params.authUser.uid) {
      return { ok: false, status: 403, error: 'Aidat kaydı kullanıcıya ait değil.' };
    }
    if (fields.status?.stringValue === 'ödendi') {
      return { ok: false, status: 409, error: 'Bu aidat kaydı zaten ödenmiş görünüyor.' };
    }

    const rawPkgId = (fields.packageId?.stringValue || params.packageId) as PackageTierId;
    const pkgId: PackageTierId =
      rawPkgId in DEFAULT_PACKAGE_CATALOG ? rawPkgId : params.packageId;
    const defaultPkg = DEFAULT_PACKAGE_CATALOG[pkgId];
    const amountTry = Math.round(readFirestoreNum(fields.amountTry));
    const durationNum = Math.round(readFirestoreNum(fields.durationMonths));
    const durationMonths = ([1, 3, 6, 12].includes(durationNum)
      ? durationNum
      : defaultPkg.durationMonths) as 1 | 3 | 6 | 12;

    if (amountTry < 1 || amountTry > 500000) {
      return { ok: false, status: 400, error: 'Aidat tutarı geçersiz.' };
    }

    return {
      ok: true,
      item: {
        purpose: 'aidat',
        packageId: pkgId,
        packageName: fields.packageName?.stringValue || defaultPkg.name,
        durationMonths,
        amountTry,
        pendingPaymentId: params.pendingPaymentId,
      },
    };
  }

  // Üyelik paketi tutarı yetkili Firestore paket yapılandırmasından (yoksa varsayılan katalogdan) okunur
  const fallbackPkg = DEFAULT_PACKAGE_CATALOG[params.packageId];
  if (!baseUrl) {
    return {
      ok: true,
      item: {
        purpose: 'membership',
        packageId: params.packageId,
        packageName: fallbackPkg.name,
        durationMonths: fallbackPkg.durationMonths,
        amountTry: fallbackPkg.priceTry,
      },
    };
  }

  try {
    const pkgRes = await fetch(
      `${baseUrl}/membershipPackages/${encodeURIComponent(params.packageId)}`,
      {
        headers: {
          Authorization: `Bearer ${params.authUser.token}`,
        },
      }
    );
    if (pkgRes.ok) {
      const pkgDoc = (await pkgRes.json()) as {
        fields?: {
          name?: { stringValue?: string };
          durationMonths?: { integerValue?: string; doubleValue?: number };
          priceTry?: { integerValue?: string; doubleValue?: number };
          isActive?: { booleanValue?: boolean };
        };
      };
      const fields = pkgDoc.fields;
      if (fields) {
        if (fields.isActive?.booleanValue === false) {
          return {
            ok: false,
            status: 400,
            error: 'Seçilen üyelik paketi şu anda satışa kapalı.',
          };
        }
        const remotePrice = Math.round(readFirestoreNum(fields.priceTry));
        const remoteDuration = Math.round(readFirestoreNum(fields.durationMonths));
        if (remotePrice >= 1 && remotePrice <= 500000) {
          return {
            ok: true,
            item: {
              purpose: 'membership',
              packageId: params.packageId,
              packageName: fields.name?.stringValue || fallbackPkg.name,
              durationMonths: ([1, 3, 6, 12].includes(remoteDuration)
                ? remoteDuration
                : fallbackPkg.durationMonths) as 1 | 3 | 6 | 12,
              amountTry: remotePrice,
            },
          };
        }
      }
    }
  } catch {
    // Varsayılan katalogla devam et
  }

  return {
    ok: true,
    item: {
      purpose: 'membership',
      packageId: params.packageId,
      packageName: fallbackPkg.name,
      durationMonths: fallbackPkg.durationMonths,
      amountTry: fallbackPkg.priceTry,
    },
  };
}

export function generateServerReceiptNumber(txId: string): string {
  const year = new Date().getUTCFullYear();
  const digest = crypto
    .createHash('sha256')
    .update(txId)
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
  return `AF-${year}-${digest}`;
}

export function buildIyzicoAuthHeader(params: {
  uriPath: string;
  bodyString: string;
  apiKey: string;
  secretKey: string;
  randomKey: string;
}): string {
  const dataToEncrypt = `${params.randomKey}${params.uriPath}${params.bodyString}`;
  const signatureHex = crypto
    .createHmac('sha256', params.secretKey)
    .update(dataToEncrypt, 'utf8')
    .digest('hex');
  const authPayload = `apiKey:${params.apiKey}&randomKey:${params.randomKey}&signature:${signatureHex}`;
  return `IYZWSv2 ${Buffer.from(authPayload, 'utf8').toString('base64')}`;
}

export async function createStripeCheckoutSession(params: {
  authUser: VerifiedAuthUser;
  item: AuthoritativePaymentItem;
  origin: string;
}): Promise<{ sessionId: string; checkoutUrl: string }> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('STRIPE_NOT_CONFIGURED');
  }

  const body = new URLSearchParams();
  body.set('mode', 'payment');
  body.set('payment_method_types[0]', 'card');
  body.set('line_items[0][price_data][currency]', 'try');
  body.set(
    'line_items[0][price_data][unit_amount]',
    String(Math.round(params.item.amountTry * 100))
  );
  body.set(
    'line_items[0][price_data][product_data][name]',
    `Akın Fitness Salonu · ${params.item.packageName}`
  );
  body.set(
    'line_items[0][price_data][product_data][description]',
    params.item.purpose === 'aidat'
      ? 'Üyelik Aidat Ödemesi'
      : `${params.item.durationMonths} Aylık Salon Üyeliği`
  );
  body.set('line_items[0][quantity]', '1');
  if (params.authUser.email) {
    body.set('customer_email', params.authUser.email);
  }
  body.set('client_reference_id', params.authUser.uid);
  body.set('metadata[userId]', params.authUser.uid);
  body.set('metadata[purpose]', params.item.purpose);
  body.set('metadata[packageId]', params.item.packageId);
  if (params.item.pendingPaymentId) {
    body.set('metadata[pendingPaymentId]', params.item.pendingPaymentId);
  }
  body.set(
    'success_url',
    `${params.origin}/uyelik?posStatus=success&posProvider=stripe&sessionId={CHECKOUT_SESSION_ID}`
  );
  body.set(
    'cancel_url',
    `${params.origin}/uyelik?posStatus=cancelled&posProvider=stripe`
  );

  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = (await response.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };
  if (!response.ok || !data.id || !data.url) {
    throw new Error(data.error?.message || 'Stripe ödeme oturumu başlatılamadı.');
  }

  return {
    sessionId: data.id,
    checkoutUrl: data.url,
  };
}

export async function retrieveAndVerifyStripeSession(params: {
  sessionId: string;
  expectedUserId: string;
}): Promise<VerifiedPosResult> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('STRIPE_NOT_CONFIGURED');
  }

  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(
      params.sessionId
    )}?expand[]=payment_intent.payment_method`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  const session = (await response.json()) as {
    id?: string;
    payment_status?: string;
    status?: string;
    amount_total?: number;
    currency?: string;
    client_reference_id?: string;
    metadata?: {
      userId?: string;
      purpose?: string;
      packageId?: string;
      pendingPaymentId?: string;
    };
    payment_intent?:
      | string
      | {
          id?: string;
          payment_method?: {
            card?: {
              last4?: string;
              brand?: string;
            };
          };
        };
    error?: { message?: string };
  };

  if (!response.ok || !session.id) {
    throw new Error(session.error?.message || 'Stripe ödeme oturumu doğrulanamadı.');
  }

  if (
    session.metadata?.userId !== params.expectedUserId &&
    session.client_reference_id !== params.expectedUserId
  ) {
    throw new Error('STRIPE_OWNERSHIP_MISMATCH');
  }

  if (session.payment_status !== 'paid') {
    throw new Error('Ödeme henüz Stripe üzerinde tamamlanmamış.');
  }

  const piObj =
    typeof session.payment_intent === 'object' && session.payment_intent
      ? session.payment_intent
      : null;
  const providerTxId = piObj?.id || (typeof session.payment_intent === 'string' ? session.payment_intent : session.id);
  const rawPurpose = session.metadata?.purpose === 'aidat' ? 'aidat' : 'membership';
  const rawPkg = (session.metadata?.packageId || 'monthly') as PackageTierId;
  const packageId: PackageTierId = rawPkg in DEFAULT_PACKAGE_CATALOG ? rawPkg : 'monthly';
  const paidAmountTry = Math.round((Number(session.amount_total) || 0) / 100);

  return {
    verified: true,
    provider: 'stripe',
    providerTransactionId: providerTxId,
    receiptNumber: generateServerReceiptNumber(providerTxId),
    paidAmountTry,
    currency: 'TRY',
    purpose: rawPurpose,
    packageId,
    pendingPaymentId: session.metadata?.pendingPaymentId || undefined,
    cardLast4: piObj?.payment_method?.card?.last4,
    cardBrand: piObj?.payment_method?.card?.brand?.toUpperCase(),
  };
}

export async function createIyzicoCheckoutForm(params: {
  authUser: VerifiedAuthUser;
  item: AuthoritativePaymentItem;
  origin: string;
  clientIp: string;
}): Promise<{ token: string; checkoutUrl: string }> {
  const apiKey = process.env.IYZICO_API_KEY?.trim();
  const secretKey = process.env.IYZICO_SECRET_KEY?.trim();
  if (!apiKey || !secretKey) {
    throw new Error('IYZICO_NOT_CONFIGURED');
  }

  const { url: baseUrl } = resolveSafeIyzicoBaseUrl();
  const uriPath = '/payment/iyzipos/checkoutform/initialize/auth/ecom';
  const conversationId = `${params.authUser.uid}::${params.item.purpose}::${params.item.packageId}::${
    params.item.pendingPaymentId || 'none'
  }::${Date.now()}`;
  const priceStr = params.item.amountTry.toFixed(2);
  const memberEmail = params.authUser.email || `member.${params.authUser.uid.slice(0, 8)}@akinfitness.local`;

  const payload = {
    locale: 'tr',
    conversationId,
    price: priceStr,
    paidPrice: priceStr,
    currency: 'TRY',
    basketId: `AKIN_${params.item.packageId}_${Date.now()}`,
    paymentGroup: 'PRODUCT',
    callbackUrl: `${params.origin}/api/payments/iyzico-callback`,
    enabledInstallments: [1, 2, 3, 6],
    buyer: {
      id: params.authUser.uid.slice(0, 64),
      name: 'Akın Fitness',
      surname: 'Üyesi',
      gsmNumber: '+905550000000',
      email: memberEmail,
      identityNumber: '11111111110',
      registrationAddress: 'Akın Fitness Salonu Üyelik Adresi',
      ip: params.clientIp || '127.0.0.1',
      city: 'Istanbul',
      country: 'Turkey',
    },
    billingAddress: {
      contactName: 'Akın Fitness Üyesi',
      city: 'Istanbul',
      country: 'Turkey',
      address: 'Akın Fitness Salonu',
    },
    basketItems: [
      {
        id: params.item.pendingPaymentId || params.item.packageId,
        name: `Akın Fitness · ${params.item.packageName}`,
        category1: 'Spor Salonu Üyelik',
        itemType: 'VIRTUAL',
        price: priceStr,
      },
    ],
  };

  const bodyString = JSON.stringify(payload);
  const randomKey = crypto.randomBytes(12).toString('hex');
  const authHeader = buildIyzicoAuthHeader({
    uriPath,
    bodyString,
    apiKey,
    secretKey,
    randomKey,
  });

  const response = await fetch(`${baseUrl}${uriPath}`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'x-iyzi-rnd': randomKey,
      'Content-Type': 'application/json',
    },
    body: bodyString,
  });

  const data = (await response.json()) as {
    status?: string;
    token?: string;
    paymentPageUrl?: string;
    errorMessage?: string;
  };

  if (!response.ok || data.status !== 'success' || !data.token || !data.paymentPageUrl) {
    throw new Error(data.errorMessage || 'iyzico ödeme formu başlatılamadı.');
  }

  return {
    token: data.token,
    checkoutUrl: data.paymentPageUrl,
  };
}

export async function retrieveAndVerifyIyzicoToken(params: {
  token: string;
  expectedUserId: string;
}): Promise<VerifiedPosResult> {
  const apiKey = process.env.IYZICO_API_KEY?.trim();
  const secretKey = process.env.IYZICO_SECRET_KEY?.trim();
  if (!apiKey || !secretKey) {
    throw new Error('IYZICO_NOT_CONFIGURED');
  }

  const { url: baseUrl } = resolveSafeIyzicoBaseUrl();
  const uriPath = '/payment/iyzipos/checkoutform/auth/ecom/detail';
  const bodyString = JSON.stringify({
    locale: 'tr',
    token: params.token,
  });
  const randomKey = crypto.randomBytes(12).toString('hex');
  const authHeader = buildIyzicoAuthHeader({
    uriPath,
    bodyString,
    apiKey,
    secretKey,
    randomKey,
  });

  const response = await fetch(`${baseUrl}${uriPath}`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'x-iyzi-rnd': randomKey,
      'Content-Type': 'application/json',
    },
    body: bodyString,
  });

  const detail = (await response.json()) as {
    status?: string;
    paymentStatus?: string;
    paymentId?: string;
    conversationId?: string;
    paidPrice?: number | string;
    lastFourDigits?: string;
    cardAssociation?: string;
    errorMessage?: string;
  };

  if (!response.ok || detail.status !== 'success' || detail.paymentStatus !== 'SUCCESS') {
    throw new Error(detail.errorMessage || 'iyzico ödemesi doğrulanamadı.');
  }

  const parts = (detail.conversationId || '').split('::');
  const ownerUid = parts[0];
  if (ownerUid !== params.expectedUserId) {
    throw new Error('IYZICO_OWNERSHIP_MISMATCH');
  }

  const rawPurpose = parts[1] === 'aidat' ? 'aidat' : 'membership';
  const rawPkg = (parts[2] || 'monthly') as PackageTierId;
  const packageId: PackageTierId = rawPkg in DEFAULT_PACKAGE_CATALOG ? rawPkg : 'monthly';
  const pendingPaymentId = parts[3] && parts[3] !== 'none' ? parts[3] : undefined;
  const providerTxId = detail.paymentId || `iyz_${params.token.slice(0, 18)}`;

  return {
    verified: true,
    provider: 'iyzico',
    providerTransactionId: providerTxId,
    receiptNumber: generateServerReceiptNumber(providerTxId),
    paidAmountTry: Math.round(Number(detail.paidPrice) || 0),
    currency: 'TRY',
    purpose: rawPurpose,
    packageId,
    pendingPaymentId,
    cardLast4:
      detail.lastFourDigits && /^[0-9]{4}$/.test(detail.lastFourDigits)
        ? detail.lastFourDigits
        : undefined,
    cardBrand: detail.cardAssociation?.slice(0, 30),
  };
}

export function verifyStripeWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string;
  webhookSecret: string;
  toleranceSeconds?: number;
}): boolean {
  if (!params.rawBody || !params.signatureHeader || !params.webhookSecret) {
    return false;
  }

  const tokens = params.signatureHeader.split(',').map((part) => part.trim());
  const timestampPart = tokens.find((t) => t.startsWith('t='))?.slice(2);
  const v1Signatures = tokens
    .filter((t) => t.startsWith('v1='))
    .map((t) => t.slice(3));

  if (!timestampPart || v1Signatures.length === 0) return false;
  const timestampNum = Number(timestampPart);
  if (!Number.isFinite(timestampNum)) return false;

  const tolerance = params.toleranceSeconds ?? 300;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestampNum) > tolerance) {
    return false;
  }

  const expectedHex = crypto
    .createHmac('sha256', params.webhookSecret)
    .update(`${timestampPart}.${params.rawBody}`, 'utf8')
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  return v1Signatures.some((sig) => {
    try {
      const candidateBuf = Buffer.from(sig, 'hex');
      if (candidateBuf.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(candidateBuf, expectedBuf);
    } catch {
      return false;
    }
  });
}
