import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  EquipmentItem,
  GoalId,
  LevelType,
  UserRole,
} from '../types/fitness';

export async function saveUserGoalSelection(
  user: User,
  params: {
    goal: GoalId;
    level: LevelType;
    heightCm: number;
    weightKg: number;
    weeklyDays: number;
  }
): Promise<void> {
  const userDocPath = `users/${user.uid}`;
  const displayName = (
    user.displayName ||
    user.email?.split('@')[0] ||
    'Üye'
  ).slice(0, 100);

  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        userId: user.uid,
        displayName,
        goal: params.goal,
        level: params.level,
        heightCm: params.heightCm,
        weightKg: params.weightKg,
        weeklyDays: params.weeklyDays,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userDocPath);
  }
}

export async function toggleUserEquipmentFavorite(
  user: User,
  item: EquipmentItem,
  currentlyFavorite: boolean
): Promise<void> {
  const docPath = `users/${user.uid}/favorites/${item.id}`;
  try {
    if (currentlyFavorite) {
      await deleteDoc(doc(db, 'users', user.uid, 'favorites', item.id));
    } else {
      await setDoc(doc(db, 'users', user.uid, 'favorites', item.id), {
        userId: user.uid,
        equipmentId: item.id,
        name: item.name.slice(0, 120),
        zone: item.zone.slice(0, 100),
        targetMuscle: item.targetMuscle.slice(0, 120),
        sets: item.sets.slice(0, 80),
        duration: item.duration.slice(0, 40),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      currentlyFavorite ? OperationType.DELETE : OperationType.CREATE,
      docPath
    );
  }
}

export async function toggleRoutineLikeBatch(
  userId: string,
  routineId: string,
  isAlreadyLiked: boolean,
  nextLikes: number
): Promise<void> {
  const routineRef = doc(db, 'sharedRoutines', routineId);
  const likeRef = doc(db, 'users', userId, 'likedRoutines', routineId);

  const batch = writeBatch(db);
  if (isAlreadyLiked) {
    batch.delete(likeRef);
  } else {
    batch.set(likeRef, {
      userId,
      routineId,
      createdAt: serverTimestamp(),
    });
  }
  batch.update(routineRef, {
    likesCount: nextLikes,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
