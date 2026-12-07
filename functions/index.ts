/**
 * Akın Fitness Salonu — Firebase Cloud Functions v2 Tetikleyicileri (Blaze Plan Opsiyonel)
 *
 * AI Studio Starter Tier ortamında bildirimler doğrudan `/api/notifications/appointment`
 * uç noktası üzerinden Resend ve Twilio'ya iletilir. Firebase Blaze planına geçildiğinde
 * bu dosya `firebase deploy --only functions` ile arka plan tetikleyicisi olarak devreye alınabilir.
 */
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function dispatchAppointmentNotice(params: {
  recipientName: string;
  email?: string;
  phone?: string;
  status: string;
  when: string;
}) {
  const isApproved = params.status === 'yayında' || params.status === 'onaylandı';
  const isCancelled = params.status === 'reddedildi' || params.status === 'iptal edildi';
  if (!isApproved && !isCancelled) return;

  const subject = isApproved
    ? 'Randevunuz Onaylandı | Akın Fitness Salonu'
    : 'Randevu Durumunuz Güncellendi | Akın Fitness Salonu';
  const messageText = isApproved
    ? `Sayın ${params.recipientName}, ${params.when} tarihli randevunuz onaylanmıştır.`
    : `Sayın ${params.recipientName}, ${params.when} tarihli randevu kaydınız güncellenmiştir (${params.status}).`;

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const resendFrom =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'Akın Fitness Salonu <onboarding@resend.dev>';

  if (resendKey && params.email) {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFrom,
        to: [params.email],
        subject,
        html: `<p>${escapeHtml(messageText)}</p>`,
        text: messageText,
      }),
    });
  }

  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNum = process.env.TWILIO_FROM_NUMBER?.trim();
  if (sid && token && fromNum && params.phone) {
    const authBasic = Buffer.from(`${sid}:${token}`).toString('base64');
    const body = new URLSearchParams({
      To: params.phone,
      From: fromNum,
      Body: `[Akın Fitness] ${messageText}`.slice(0, 480),
    });
    await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authBasic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
  }
}

export const onPublicAppointmentStatusChange = onDocumentUpdated(
  {
    document: 'publicAppointments/{appointmentId}',
    secrets: ['RESEND_API_KEY', 'TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'],
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after || before.status === after.status) return;

    await dispatchAppointmentNotice({
      recipientName: String(after.fullName || 'Misafir'),
      email: typeof after.email === 'string' ? after.email : '',
      phone: typeof after.phone === 'string' ? after.phone : '',
      status: String(after.status || ''),
      when: String(after.preferredTime || ''),
    });
  }
);

export const onMemberAppointmentStatusChange = onDocumentUpdated(
  {
    document: 'users/{userId}/appointments/{appointmentId}',
    secrets: ['RESEND_API_KEY', 'TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'],
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after || before.status === after.status) return;

    await dispatchAppointmentNotice({
      recipientName: String(after.fullName || 'Üye'),
      email: typeof after.email === 'string' ? after.email : '',
      phone: typeof after.phone === 'string' ? after.phone : '',
      status: String(after.status || ''),
      when: String(after.preferredTime || ''),
    });
  }
);
