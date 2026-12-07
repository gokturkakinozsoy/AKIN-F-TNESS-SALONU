import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import i18n from '../i18n';
import {
  flushOfflineMutationQueue,
  type OfflineMutationItem,
  type OfflineQueueFlushResult,
} from '../utils/offlineMutationQueue';
import { notifyToast } from '../utils/toast';

async function executeOfflineMutation(item: OfflineMutationItem): Promise<void> {
  if (item.collection === 'workoutLogs') {
    const docRef = doc(db, 'users', item.userId, 'workoutLogs', item.docId);
    if (item.action === 'delete') {
      await deleteDoc(docRef);
      return;
    }

    const payload: Record<string, unknown> = {
      userId: item.userId,
      routineTitle: item.payload.routineTitle,
      category: item.payload.category,
      completedSets: item.payload.completedSets,
      weightKg: item.payload.weightKg,
      durationMin: item.payload.durationMin,
      performedDate: item.payload.performedDate,
      createdAt: serverTimestamp(),
    };
    if (item.payload.muscleGroup) {
      payload.muscleGroup = item.payload.muscleGroup;
    }
    if (item.payload.routineId) {
      payload.routineId = item.payload.routineId;
    }
    if (item.payload.notes) {
      payload.notes = item.payload.notes;
    }
    await setDoc(docRef, payload);
    return;
  }

  const weightDocRef = doc(db, 'users', item.userId, 'weightLogs', item.docId);
  if (item.action === 'delete') {
    await deleteDoc(weightDocRef);
    return;
  }

  const weightPayload: Record<string, unknown> = {
    userId: item.userId,
    weightKg: item.payload.weightKg,
    recordedDate: item.payload.recordedDate,
    createdAt: serverTimestamp(),
  };
  if (item.payload.bodyFatPct !== undefined) {
    weightPayload.bodyFatPct = item.payload.bodyFatPct;
  }
  if (item.payload.waistCm !== undefined) {
    weightPayload.waistCm = item.payload.waistCm;
  }
  if (item.payload.chestCm !== undefined) {
    weightPayload.chestCm = item.payload.chestCm;
  }
  if (item.payload.armCm !== undefined) {
    weightPayload.armCm = item.payload.armCm;
  }
  if (item.payload.notes) {
    weightPayload.notes = item.payload.notes;
  }
  await setDoc(weightDocRef, weightPayload);
}

export async function flushUserOfflineMutations(
  uid: string
): Promise<OfflineQueueFlushResult> {
  const result = await flushOfflineMutationQueue(uid, executeOfflineMutation);
  if (result.syncedCount > 0) {
    notifyToast.success(
      i18n.t('offlineWorkout.syncedSuccess', {
        count: result.syncedCount,
        defaultValue: `${result.syncedCount} çevrimdışı kayıt Firestore'a eşitlendi.`,
      })
    );
  }
  return result;
}
