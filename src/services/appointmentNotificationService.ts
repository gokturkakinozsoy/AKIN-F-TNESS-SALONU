import { auth } from '../firebase';
import type { AppointmentNotificationPayload } from '../../shared/schemas/workoutSchemas';

export interface NotificationChannelStatus {
  attempted: boolean;
  sent: boolean;
  configured: boolean;
  sentCount?: number;
  reason?: string;
}

export interface AppointmentDispatchResult {
  ok: boolean;
  email: NotificationChannelStatus;
  sms: NotificationChannelStatus;
  push?: NotificationChannelStatus;
  summaryText: string;
}

function buildSummaryText(
  email: NotificationChannelStatus,
  sms: NotificationChannelStatus,
  push?: NotificationChannelStatus
): string {
  const parts: string[] = [];
  if (email.sent) parts.push('E-posta iletildi');
  if (sms.sent) parts.push('SMS iletildi');
  if (push?.sent) parts.push('Web Push iletildi');
  if (parts.length > 0) {
    return `${parts.join(' & ')}.`;
  }
  if (!email.configured && !sms.configured && !push?.configured) {
    return 'Uygulama içi bildirim kaydedildi (Resend/Twilio/FCM yapılandırıldığında E-posta, SMS ve Push otomatik gönderilir).';
  }
  return 'Uygulama içi bildirim kaydedildi.';
}

export async function dispatchExternalAppointmentNotification(
  payload: AppointmentNotificationPayload
): Promise<AppointmentDispatchResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      ok: false,
      email: { attempted: false, sent: false, configured: false },
      sms: { attempted: false, sent: false, configured: false },
      push: { attempted: false, sent: false, configured: false },
      summaryText: 'Oturum doğrulanamadığı için harici bildirim gönderilemedi.',
    };
  }

  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/notifications/appointment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return {
        ok: false,
        email: { attempted: Boolean(payload.recipientEmail), sent: false, configured: false },
        sms: { attempted: Boolean(payload.recipientPhone), sent: false, configured: false },
        push: { attempted: Boolean(payload.recipientUserId), sent: false, configured: false },
        summaryText: 'Harici bildirim servisi yanıt vermedi.',
      };
    }

    const data = (await res.json()) as {
      ok: boolean;
      email: NotificationChannelStatus;
      sms: NotificationChannelStatus;
      push?: NotificationChannelStatus;
    };

    return {
      ok: Boolean(data.ok),
      email: data.email,
      sms: data.sms,
      push: data.push,
      summaryText: buildSummaryText(data.email, data.sms, data.push),
    };
  } catch {
    return {
      ok: false,
      email: { attempted: Boolean(payload.recipientEmail), sent: false, configured: false },
      sms: { attempted: Boolean(payload.recipientPhone), sent: false, configured: false },
      push: { attempted: Boolean(payload.recipientUserId), sent: false, configured: false },
      summaryText: 'Harici bildirim isteği sırasında ağ hatası oluştu.',
    };
  }
}
