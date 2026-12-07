import {
  applyCorsHeaders,
  checkIpBurstLimit,
  isAuthorizedStaffUser,
  verifyFirebaseAuthUser,
} from '../_lib/aiHelpers';
import { dispatchFcmPushToUser } from '../_lib/fcmPush';
import {
  AppointmentNotificationSchema,
  type AppointmentNotificationPayload,
} from '../../shared/schemas/workoutSchemas';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizePhoneForTwilio(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) {
    return /^\+[1-9]\d{8,14}$/.test(digits) ? digits : '';
  }
  const onlyDigits = digits.replace(/\D/g, '');
  if (onlyDigits.startsWith('90') && onlyDigits.length === 12) {
    return `+${onlyDigits}`;
  }
  if (onlyDigits.startsWith('0') && onlyDigits.length === 11) {
    return `+90${onlyDigits.slice(1)}`;
  }
  if (onlyDigits.length === 10 && onlyDigits.startsWith('5')) {
    return `+90${onlyDigits}`;
  }
  return onlyDigits.length >= 10 && onlyDigits.length <= 15 ? `+${onlyDigits}` : '';
}

function buildNotificationCopy(payload: AppointmentNotificationPayload): {
  subject: string;
  headline: string;
  bodyText: string;
} {
  const timeInfo = [payload.appointmentDate, payload.appointmentTime]
    .filter(Boolean)
    .join(' · ');
  const tzInfo = payload.timezone ? ` (${payload.timezone})` : '';
  const when = timeInfo ? `${timeInfo}${tzInfo}` : 'Planlanan saat';

  switch (payload.eventType) {
    case 'approved':
      return {
        subject: 'Randevunuz Onaylandı | Akın Fitness Salonu',
        headline: 'Salon Randevunuz Onaylandı',
        bodyText: `Sayın ${payload.recipientName}, ${when} tarihli randevu talebiniz onaylanmıştır. ${payload.notes ? `Not: ${payload.notes}` : 'Salona gelişinizde QR kodunuz ile hızlı giriş yapabilirsiniz.'}`,
      };
    case 'rejected':
      return {
        subject: 'Randevu Talebiniz Hakkında Bilgilendirme | Akın Fitness Salonu',
        headline: 'Randevu Durumu Güncellendi',
        bodyText: `Sayın ${payload.recipientName}, ${when} için oluşturduğunuz randevu talebi şu an için uygun bulunamamıştır. ${payload.notes ? `Not: ${payload.notes}` : 'Takvim üzerinden yeni bir saat dilimi seçebilirsiniz.'}`,
      };
    case 'rescheduled':
      return {
        subject: 'Randevu Saatiniz Güncellendi | Akın Fitness Salonu',
        headline: 'Randevunuz Yeni Tarihe Ertelendi',
        bodyText: `Sayın ${payload.recipientName}, randevunuz ${when} olarak güncellenmiştir. ${payload.notes ? `Not: ${payload.notes}` : ''}`.trim(),
      };
    case 'cancelled':
      return {
        subject: 'Randevunuz İptal Edildi | Akın Fitness Salonu',
        headline: 'Randevu İptal Bilgilendirmesi',
        bodyText: `Sayın ${payload.recipientName}, ${when} tarihli randevunuz iptal edilmiştir. ${payload.notes ? `Gerekçe: ${payload.notes}` : ''}`.trim(),
      };
    case 'dues_reminder':
      return {
        subject: 'Üyelik & Aidat Hatırlatması | Akın Fitness Salonu',
        headline: 'Üyelik Aidat Ödeme Hatırlatması',
        bodyText: `Sayın ${payload.recipientName}, üyelik paketiniz için bekleyen veya yaklaşan bir aidat kaydınız bulunmaktadır. ${payload.notes || 'Üyelik & QR sayfasından ödemenizi güvenle tamamlayabilirsiniz.'}`,
      };
  }
}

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
      error: `Çok fazla bildirim isteği gönderildi. Lütfen ${ipLimit.retryAfterSec ?? 60} saniye sonra tekrar deneyin.`,
    });
    return;
  }

  const authUser = await verifyFirebaseAuthUser(req);
  if (!authUser) {
    res.status(401).json({ error: 'Oturum doğrulaması gerekli.' });
    return;
  }

  const isStaff = await isAuthorizedStaffUser(authUser);
  if (!isStaff) {
    res.status(403).json({
      error: 'E-posta veya SMS bildirimi tetiklemek için yönetici veya antrenör yetkisi gereklidir.',
    });
    return;
  }

  const parsed = AppointmentNotificationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Geçersiz bildirim isteği.',
    });
    return;
  }

  const payload = parsed.data;
  const copy = buildNotificationCopy(payload);

  const emailResult: {
    attempted: boolean;
    sent: boolean;
    configured: boolean;
    reason?: string;
  } = {
    attempted: Boolean(payload.recipientEmail),
    sent: false,
    configured: Boolean(process.env.RESEND_API_KEY?.trim()),
  };

  if (payload.recipientEmail) {
    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    const resendFrom =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      'Akın Fitness Salonu <onboarding@resend.dev>';

    if (!resendApiKey) {
      emailResult.reason = 'RESEND_API_KEY tanımlı değil.';
    } else {
      try {
        const htmlBody = `
          <div style="font-family:Inter,Arial,sans-serif;background:#121416;color:#e2e8f0;padding:24px;border-radius:12px;">
            <p style="color:#00ff66;font-size:12px;font-weight:700;letter-spacing:0.08em;margin:0 0 8px;">AKIN FİTNESS SALONU</p>
            <h2 style="margin:0 0 12px;font-size:20px;color:#ffffff;">${escapeHtml(copy.headline)}</h2>
            <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#cbd5e1;">${escapeHtml(copy.bodyText)}</p>
            <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:16px 0;" />
            <p style="margin:0;font-size:12px;color:#94a3b8;">Gönderen: ${escapeHtml(payload.senderName)}</p>
          </div>
        `;

        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [payload.recipientEmail],
            subject: copy.subject,
            html: htmlBody,
            text: copy.bodyText,
          }),
        });

        if (resp.ok) {
          emailResult.sent = true;
        } else {
          const errText = await resp.text();
          emailResult.reason = `Resend HTTP ${resp.status}: ${errText.slice(0, 120)}`;
        }
      } catch (err) {
        emailResult.reason =
          err instanceof Error ? err.message : 'E-posta gönderimi başarısız oldu.';
      }
    }
  } else {
    emailResult.reason = 'Alıcı e-posta adresi bulunmuyor.';
  }

  const smsResult: {
    attempted: boolean;
    sent: boolean;
    configured: boolean;
    reason?: string;
  } = {
    attempted: Boolean(payload.recipientPhone),
    sent: false,
    configured: Boolean(
      process.env.TWILIO_ACCOUNT_SID?.trim() &&
        process.env.TWILIO_AUTH_TOKEN?.trim() &&
        process.env.TWILIO_FROM_NUMBER?.trim()
    ),
  };

  if (payload.recipientPhone) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim();
    const toNumber = normalizePhoneForTwilio(payload.recipientPhone);

    if (!accountSid || !authToken || !fromNumber) {
      smsResult.reason = 'Twilio ortam değişkenleri tanımlı değil.';
    } else if (!toNumber) {
      smsResult.reason = 'Geçerli telefon numarası formatı bulunamadı.';
    } else {
      try {
        const authBasic = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
        const form = new URLSearchParams({
          To: toNumber,
          From: fromNumber,
          Body: `[Akın Fitness] ${copy.bodyText}`.slice(0, 480),
        });

        const resp = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authBasic}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: form.toString(),
          }
        );

        if (resp.ok) {
          smsResult.sent = true;
        } else {
          const errText = await resp.text();
          smsResult.reason = `Twilio HTTP ${resp.status}: ${errText.slice(0, 120)}`;
        }
      } catch (err) {
        smsResult.reason =
          err instanceof Error ? err.message : 'SMS gönderimi başarısız oldu.';
      }
    }
  } else {
    smsResult.reason = 'Alıcı telefon numarası bulunmuyor.';
  }

  const pushResult = await dispatchFcmPushToUser({
    recipientUserId: payload.recipientUserId || '',
    title: copy.headline,
    body: copy.bodyText,
    url: '/profil',
    tag: `appointment_${payload.eventType}`,
    callerIdToken: authUser.token,
  });

  res.status(200).json({
    ok: true,
    email: emailResult,
    sms: smsResult,
    push: pushResult,
  });
}
