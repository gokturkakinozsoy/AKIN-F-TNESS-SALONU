import { auth } from '../firebase';
import type {
  MembershipPackageId,
  OnlinePaymentProvider,
} from '../types/fitness';

export interface PaymentGatewayCapabilities {
  stripeConfigured: boolean;
  iyzicoConfigured: boolean;
  iyzicoMode: 'sandbox' | 'live';
  activeProviders: OnlinePaymentProvider[];
}

export interface PosCheckoutInitResult {
  mode: 'redirect';
  provider: OnlinePaymentProvider;
  sessionId?: string;
  token?: string;
  checkoutUrl: string;
  amountTry: number;
}

export interface PosVerifiedResult {
  verified: boolean;
  provider: OnlinePaymentProvider;
  providerTransactionId: string;
  receiptNumber: string;
  paidAmountTry: number;
  currency: 'TRY';
  purpose: 'membership' | 'aidat';
  packageId: MembershipPackageId;
  pendingPaymentId?: string;
  cardLast4?: string;
  cardBrand?: string;
}

export class PosGatewayNotConfiguredError extends Error {
  provider: OnlinePaymentProvider;
  constructor(provider: OnlinePaymentProvider, message: string) {
    super(message);
    this.name = 'PosGatewayNotConfiguredError';
    this.provider = provider;
  }
}

export async function fetchPaymentGatewayCapabilities(): Promise<PaymentGatewayCapabilities> {
  try {
    const res = await fetch('/api/payments/providers', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        stripeConfigured: false,
        iyzicoConfigured: false,
        iyzicoMode: 'sandbox',
        activeProviders: [],
      };
    }
    return (await res.json()) as PaymentGatewayCapabilities;
  } catch {
    return {
      stripeConfigured: false,
      iyzicoConfigured: false,
      iyzicoMode: 'sandbox',
      activeProviders: [],
    };
  }
}

async function getBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Ödeme işlemi için oturum açmalısınız.');
  }
  return user.getIdToken();
}

export async function initiateOnlinePosCheckout(params: {
  provider: OnlinePaymentProvider;
  purpose: 'membership' | 'aidat';
  packageId: MembershipPackageId;
  pendingPaymentId?: string;
}): Promise<PosCheckoutInitResult> {
  const token = await getBearerToken();
  const res = await fetch('/api/payments/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<PosCheckoutInitResult> & {
    error?: string;
    configured?: boolean;
  };

  if (res.status === 503 || data.configured === false) {
    throw new PosGatewayNotConfiguredError(
      params.provider,
      data.error ||
        'Sanal POS anahtarları sunucuda tanımlı değil. Lütfen Havale/EFT veya Salon Veznesi ile devam edin.'
    );
  }

  if (!res.ok || !data.checkoutUrl) {
    throw new Error(data.error || 'Sanal POS ödeme oturumu başlatılamadı.');
  }

  return data as PosCheckoutInitResult;
}

export async function verifyOnlinePosPayment(params: {
  provider: OnlinePaymentProvider;
  sessionId?: string;
  token?: string;
}): Promise<PosVerifiedResult> {
  const idToken = await getBearerToken();
  const res = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<PosVerifiedResult> & {
    error?: string;
  };

  if (!res.ok || !data.verified) {
    throw new Error(data.error || 'Sanal POS ödemesi doğrulanamadı.');
  }

  return data as PosVerifiedResult;
}
