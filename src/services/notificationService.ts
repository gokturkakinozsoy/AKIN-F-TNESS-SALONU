import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AppNotificationDoc,
  NotificationActionView,
  NotificationType,
} from '../types/fitness';

export interface CreateNotificationInput {
  recipientUserId: string;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  message: string;
  actionView?: NotificationActionView;
  relatedId?: string;
  deterministicId?: string;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
}

function buildPayload(input: CreateNotificationInput): Record<string, unknown> {
  const title = input.title.trim().slice(0, 120);
  const message = input.message.trim().slice(0, 500);
  const senderName = (input.senderName || 'Akın Fitness').trim().slice(0, 100);

  const payload: Record<string, unknown> = {
    userId: input.recipientUserId,
    senderId: input.senderId,
    senderName: senderName.length >= 1 ? senderName : 'Akın Fitness',
    type: input.type,
    title: title.length >= 2 ? title : 'Salon Bildirimi',
    message: message.length >= 5 ? message : 'Yeni bir güncellemeniz var.',
    isRead: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.actionView) {
    payload.actionView = input.actionView;
  }
  if (input.relatedId && input.relatedId.trim()) {
    payload.relatedId = input.relatedId.trim().slice(0, 128);
  }

  return payload;
}

export async function createNotification(
  input: CreateNotificationInput
): Promise<string | null> {
  if (!input.recipientUserId || !input.senderId) return null;
  const notifId = input.deterministicId
    ? sanitizeId(input.deterministicId)
    : `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const docPath = `users/${input.recipientUserId}/notifications/${notifId}`;

  try {
    await setDoc(
      doc(db, 'users', input.recipientUserId, 'notifications', notifId),
      buildPayload(input)
    );
    return notifId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
    return null;
  }
}

export async function createDeterministicNotificationIfMissing(
  input: CreateNotificationInput & { deterministicId: string }
): Promise<void> {
  if (!input.recipientUserId || !input.senderId) return;
  const notifId = sanitizeId(input.deterministicId);
  const storageKey = `akin_notif_once_${input.recipientUserId}_${notifId}`;

  try {
    if (
      typeof window !== 'undefined' &&
      window.localStorage.getItem(storageKey) === '1'
    ) {
      return;
    }
  } catch {
    // localStorage kısıtlı ortamlarda sessizce Firestore kontrolüne geç
  }

  const docPath = `users/${input.recipientUserId}/notifications/${notifId}`;
  const docRef = doc(
    db,
    'users',
    input.recipientUserId,
    'notifications',
    notifId
  );

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, buildPayload(input));
    }
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(storageKey, '1');
      }
    } catch {
      // ignore storage errors
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function markNotificationAsRead(
  userId: string,
  notificationId: string
): Promise<void> {
  const docPath = `users/${userId}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notifications', notificationId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function markAllNotificationsAsRead(
  userId: string,
  unreadList: AppNotificationDoc[]
): Promise<void> {
  if (unreadList.length === 0) return;
  const batch = writeBatch(db);
  for (const item of unreadList.slice(0, 50)) {
    batch.update(doc(db, 'users', userId, 'notifications', item.id), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `users/${userId}/notifications`
    );
  }
}

export async function removeUserNotification(
  userId: string,
  notificationId: string
): Promise<void> {
  const docPath = `users/${userId}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notifications', notificationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}
