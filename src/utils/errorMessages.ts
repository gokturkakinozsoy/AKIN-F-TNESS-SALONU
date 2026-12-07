export type FriendlyErrorKind = 'network' | 'permission' | 'auth' | 'unknown';

export interface FriendlyErrorResult {
  title: string;
  message: string;
  kind: FriendlyErrorKind;
}

function extractRawErrorText(error: unknown): { code?: string; message: string } {
  if (!error) {
    return { message: '' };
  }

  if (typeof error === 'object') {
    const record = error as { code?: unknown; message?: unknown };
    const code = typeof record.code === 'string' ? record.code : undefined;
    const rawMsg = typeof record.message === 'string' ? record.message : String(error);

    if (rawMsg.startsWith('{') && rawMsg.includes('"error"')) {
      try {
        const parsed = JSON.parse(rawMsg) as { error?: string };
        if (typeof parsed.error === 'string') {
          return { code, message: parsed.error };
        }
      } catch {
        // JSON ayrıştırma başarısızsa ham metinle devam et
      }
    }

    return { code, message: rawMsg };
  }

  const text = String(error);
  if (text.startsWith('{') && text.includes('"error"')) {
    try {
      const parsed = JSON.parse(text) as { error?: string };
      if (typeof parsed.error === 'string') {
        return { message: parsed.error };
      }
    } catch {
      // Ham metinle devam et
    }
  }

  return { message: text };
}

export function isOfflineBrowserError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const { code, message } = extractRawErrorText(error);
  const lower = `${code || ''} ${message}`.toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('client is offline') ||
    lower.includes('network-request-failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('deadline-exceeded')
  );
}

export function getFriendlyErrorMessage(error: unknown): FriendlyErrorResult {
  const { code, message } = extractRawErrorText(error);
  const combined = `${code || ''} ${message}`.toLowerCase();

  if (
    isOfflineBrowserError(error) ||
    combined.includes('offline') ||
    combined.includes('network')
  ) {
    return {
      kind: 'network',
      title: 'İnternet Bağlantısı Kurulamadı',
      message:
        'Sunuculara şu anda ulaşılamıyor. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
    };
  }

  if (
    combined.includes('requires-recent-login') ||
    combined.includes('auth/requires-recent-login')
  ) {
    return {
      kind: 'auth',
      title: 'Güvenlik Doğrulaması Gerekli',
      message:
        'Bu hassas işlem için yakın zamanda giriş yapmış olmanız gerekiyor. Lütfen çıkış yapıp yeniden giriş yaptıktan sonra tekrar deneyin.',
    };
  }

  if (combined.includes('unauthenticated') || combined.includes('auth/')) {
    return {
      kind: 'auth',
      title: 'Oturum Doğrulaması Gerekli',
      message:
        'Oturum süreniz dolmuş veya kimlik doğrulama tamamlanamamış olabilir. Lütfen tekrar giriş yapın.',
    };
  }

  if (
    combined.includes('permission-denied') ||
    combined.includes('missing or insufficient permissions')
  ) {
    return {
      kind: 'permission',
      title: 'Erişim Yetkisi Bulunmuyor',
      message:
        'Bu veriyi görüntüleme veya değiştirme yetkiniz yok. Hesap rolünüzün veya oturum durumunuzun güncel olduğundan emin olun.',
    };
  }

  if (combined.includes('resource-exhausted') || combined.includes('quota')) {
    return {
      kind: 'unknown',
      title: 'İşlem Sınırına Ulaşıldı',
      message:
        'Kısa süre içinde çok fazla istek gönderildi. Lütfen birkaç dakika bekleyip tekrar deneyin.',
    };
  }

  return {
    kind: 'unknown',
    title: 'Beklenmeyen Bir Sorun Oluştu',
    message:
      'İşlem sırasında teknik bir aksaklık yaşandı. Sayfayı yenileyebilir veya internet bağlantınızı kontrol ederek tekrar deneyebilirsiniz.',
  };
}
