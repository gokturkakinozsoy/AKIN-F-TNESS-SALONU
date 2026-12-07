import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { PushNotificationPreferences } from '../types/fitness';
import {
  type BrowserPushPermission,
  DEFAULT_PUSH_PREFERENCES,
  getBrowserNotificationPermission,
  getOrCreatePushDeviceId,
  hasConfiguredFcmVapidKey,
  isPushNotificationApiSupported,
  obtainFcmTokenIfConfigured,
  readStoredPushPreferences,
  removePushSubscriptionFromFirestore,
  savePushSubscriptionToFirestore,
  showLocalPushNotification,
  subscribeForegroundFcmMessages,
  writeStoredPushPreferences,
} from '../utils/webPushNotifications';
import { notifyToast } from '../utils/toast';

export interface EnablePushResult {
  ok: boolean;
  permission: BrowserPushPermission;
  fcmToken: string | null;
}

export function usePushNotifications(currentUser: User | null) {
  const uid = currentUser?.uid ?? '';
  const [permission, setPermission] = useState<BrowserPushPermission>(() =>
    getBrowserNotificationPermission()
  );
  const [preferences, setPreferences] = useState<PushNotificationPreferences>(() =>
    uid ? readStoredPushPreferences(uid) : { ...DEFAULT_PUSH_PREFERENCES }
  );
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState(false);

  const isSupported = isPushNotificationApiSupported();
  const hasVapidKey = hasConfiguredFcmVapidKey();

  useEffect(() => {
    setPermission(getBrowserNotificationPermission());
    if (!uid) {
      setPreferences({ ...DEFAULT_PUSH_PREFERENCES });
      setFcmToken(null);
      return;
    }
    setPreferences(readStoredPushPreferences(uid));
  }, [uid]);

  const isPushActive =
    Boolean(currentUser) && preferences.enabled && permission === 'granted';

  // Etkinse ön plan FCM mesajlarını dinle ve cihaz aboneliğini Firestore ile eşitle
  useEffect(() => {
    if (!currentUser || !isPushActive) return;

    let active = true;
    let unsubForeground = () => {};

    const syncDevice = async () => {
      const deviceId = getOrCreatePushDeviceId();
      const { token } = await obtainFcmTokenIfConfigured();
      if (!active) return;
      if (token) setFcmToken(token);

      await savePushSubscriptionToFirestore({
        userId: currentUser.uid,
        deviceId,
        channelMode: token ? 'fcm' : 'browser',
        fcmToken: token,
        preferences,
      });

      unsubForeground = await subscribeForegroundFcmMessages(async (msg) => {
        await showLocalPushNotification({
          title: msg.title,
          body: msg.body,
          tag: msg.tag || 'akin-fcm-foreground',
          url: msg.url || '/profil',
        });
        if (msg.body) {
          notifyToast.info(`${msg.title} — ${msg.body}`);
        }
      });
    };

    void syncDevice();

    return () => {
      active = false;
      unsubForeground();
    };
  }, [currentUser, isPushActive, preferences]);

  const enablePushNotifications = useCallback(async (): Promise<EnablePushResult> => {
    const currentPerm = getBrowserNotificationPermission();
    setPermission(currentPerm);

    if (currentPerm === 'unsupported' || typeof Notification === 'undefined') {
      return { ok: false, permission: 'unsupported', fcmToken: null };
    }

    setSubscribing(true);
    try {
      let resolvedPerm: NotificationPermission = Notification.permission;
      if (resolvedPerm === 'default') {
        resolvedPerm = await Notification.requestPermission();
      }
      setPermission(resolvedPerm);

      if (resolvedPerm !== 'granted') {
        return { ok: false, permission: resolvedPerm, fcmToken: null };
      }

      const nextPrefs: PushNotificationPreferences = {
        ...preferences,
        enabled: true,
      };
      setPreferences(nextPrefs);
      if (uid) {
        writeStoredPushPreferences(uid, nextPrefs);
      }

      const { token } = await obtainFcmTokenIfConfigured();
      setFcmToken(token);

      if (currentUser) {
        const deviceId = getOrCreatePushDeviceId();
        await savePushSubscriptionToFirestore({
          userId: currentUser.uid,
          deviceId,
          channelMode: token ? 'fcm' : 'browser',
          fcmToken: token,
          preferences: nextPrefs,
        });
      }

      return { ok: true, permission: 'granted', fcmToken: token };
    } finally {
      setSubscribing(false);
    }
  }, [currentUser, preferences, uid]);

  const disablePushNotifications = useCallback(async (): Promise<void> => {
    const nextPrefs: PushNotificationPreferences = {
      ...preferences,
      enabled: false,
    };
    setPreferences(nextPrefs);
    setFcmToken(null);
    if (uid) {
      writeStoredPushPreferences(uid, nextPrefs);
      const deviceId = getOrCreatePushDeviceId();
      await removePushSubscriptionFromFirestore(uid, deviceId);
    }
  }, [preferences, uid]);

  const updatePreferences = useCallback(
    async (patch: Partial<PushNotificationPreferences>): Promise<void> => {
      const nextPrefs: PushNotificationPreferences = {
        ...preferences,
        ...patch,
      };
      setPreferences(nextPrefs);
      if (uid) {
        writeStoredPushPreferences(uid, nextPrefs);
        if (nextPrefs.enabled && getBrowserNotificationPermission() === 'granted') {
          const deviceId = getOrCreatePushDeviceId();
          await savePushSubscriptionToFirestore({
            userId: uid,
            deviceId,
            channelMode: fcmToken ? 'fcm' : 'browser',
            fcmToken,
            preferences: nextPrefs,
          });
        }
      }
    },
    [fcmToken, preferences, uid]
  );

  const sendTestNotification = useCallback(
    async (title: string, body: string): Promise<boolean> => {
      return showLocalPushNotification({
        title,
        body,
        tag: 'akin-test-push',
        url: '/ders-programi',
      });
    },
    []
  );

  return {
    isSupported,
    permission,
    preferences,
    isPushActive,
    fcmToken,
    hasVapidKey,
    subscribing,
    enablePushNotifications,
    disablePushNotifications,
    updatePreferences,
    sendTestNotification,
  };
}
