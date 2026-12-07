import {
  applyCorsHeaders,
  checkIpBurstLimit,
  isAuthorizedStaffUser,
  verifyFirebaseAuthUser,
} from '../_lib/aiHelpers';
import { dispatchFcmPushToUser } from '../_lib/fcmPush';
import { PushNotificationDispatchSchema } from '../../shared/schemas/workoutSchemas';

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
      error: `Çok fazla push bildirim isteği gönderildi. Lütfen ${ipLimit.retryAfterSec ?? 60} saniye sonra tekrar deneyin.`,
    });
    return;
  }

  const authUser = await verifyFirebaseAuthUser(req);
  if (!authUser) {
    res.status(401).json({ error: 'Oturum doğrulaması gerekli.' });
    return;
  }

  const parsed = PushNotificationDispatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Geçersiz push bildirim isteği.',
    });
    return;
  }

  const payload = parsed.data;
  const isSelf = authUser.uid === payload.recipientUserId;
  if (!isSelf) {
    const isStaff = await isAuthorizedStaffUser(authUser);
    if (!isStaff) {
      res.status(403).json({
        error: 'Başka üyelere push bildirimi göndermek için yönetici veya antrenör yetkisi gereklidir.',
      });
      return;
    }
  }

  const pushResult = await dispatchFcmPushToUser({
    recipientUserId: payload.recipientUserId,
    title: payload.title,
    body: payload.body,
    url: payload.url,
    tag: payload.tag,
    callerIdToken: authUser.token,
  });

  res.status(200).json({
    ok: true,
    push: pushResult,
  });
}
