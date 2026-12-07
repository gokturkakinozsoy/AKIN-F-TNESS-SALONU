import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ExploreRoutineDoc,
  RoutineReportReason,
} from '../types/fitness';
import { formatPrivacyAuthorName } from '../utils/exploreHelpers';

export async function submitRoutineReviewBatch(params: {
  userId: string;
  routineId: string;
  authorDisplayName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const safeRating = Math.max(1, Math.min(5, Math.round(params.rating)));
  const safeComment = params.comment.trim().slice(0, 500);
  const safeAuthor = formatPrivacyAuthorName(params.authorDisplayName).slice(0, 100);

  const routineRef = doc(db, 'sharedRoutines', params.routineId);
  const reviewRef = doc(db, 'sharedRoutines', params.routineId, 'reviews', params.userId);
  const reviewPath = `sharedRoutines/${params.routineId}/reviews/${params.userId}`;

  try {
    const [routineSnap, reviewSnap] = await Promise.all([
      getDoc(routineRef),
      getDoc(reviewRef),
    ]);

    if (!routineSnap.exists()) {
      throw new Error('Program bulunamadı.');
    }

    const routineData = routineSnap.data() as {
      ratingSum?: number;
      ratingCount?: number;
    };
    const prevSum = typeof routineData.ratingSum === 'number' ? routineData.ratingSum : 0;
    const prevCount = typeof routineData.ratingCount === 'number' ? routineData.ratingCount : 0;

    const batch = writeBatch(db);
    if (reviewSnap.exists()) {
      const existingReview = reviewSnap.data() as { rating?: number };
      const oldRating = typeof existingReview.rating === 'number' ? existingReview.rating : safeRating;
      batch.update(reviewRef, {
        authorName: safeAuthor,
        rating: safeRating,
        comment: safeComment,
        updatedAt: serverTimestamp(),
      });
      batch.update(routineRef, {
        ratingSum: Math.max(0, prevSum - oldRating + safeRating),
        ratingCount: Math.max(1, prevCount),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(reviewRef, {
        routineId: params.routineId,
        userId: params.userId,
        authorName: safeAuthor,
        rating: safeRating,
        comment: safeComment,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(routineRef, {
        ratingSum: prevSum + safeRating,
        ratingCount: prevCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reviewPath);
    throw error;
  }
}

export async function deleteRoutineReviewBatch(params: {
  routineId: string;
  reviewUserId: string;
}): Promise<void> {
  const routineRef = doc(db, 'sharedRoutines', params.routineId);
  const reviewRef = doc(
    db,
    'sharedRoutines',
    params.routineId,
    'reviews',
    params.reviewUserId
  );
  const reviewPath = `sharedRoutines/${params.routineId}/reviews/${params.reviewUserId}`;

  try {
    const [routineSnap, reviewSnap] = await Promise.all([
      getDoc(routineRef),
      getDoc(reviewRef),
    ]);
    if (!reviewSnap.exists() || !routineSnap.exists()) return;

    const routineData = routineSnap.data() as {
      ratingSum?: number;
      ratingCount?: number;
    };
    const prevSum = typeof routineData.ratingSum === 'number' ? routineData.ratingSum : 0;
    const prevCount = typeof routineData.ratingCount === 'number' ? routineData.ratingCount : 0;
    const oldRating = Number((reviewSnap.data() as { rating?: number }).rating) || 0;

    const batch = writeBatch(db);
    batch.delete(reviewRef);
    batch.update(routineRef, {
      ratingSum: Math.max(0, prevSum - oldRating),
      ratingCount: Math.max(0, prevCount - 1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, reviewPath);
    throw error;
  }
}

export async function toggleFollowAuthorBatch(params: {
  currentUserId: string;
  targetUserId: string;
  targetAuthorName: string;
}): Promise<boolean> {
  if (!params.targetUserId || params.currentUserId === params.targetUserId) {
    return false;
  }

  const followRef = doc(
    db,
    'users',
    params.currentUserId,
    'following',
    params.targetUserId
  );
  const statsRef = doc(db, 'communityStats', params.targetUserId);
  const safeAuthorName = formatPrivacyAuthorName(params.targetAuthorName).slice(0, 100);
  const followPath = `users/${params.currentUserId}/following/${params.targetUserId}`;

  try {
    const [followSnap, statsSnap] = await Promise.all([
      getDoc(followRef),
      getDoc(statsRef),
    ]);

    const currentlyFollowing = followSnap.exists();
    const batch = writeBatch(db);

    if (currentlyFollowing) {
      batch.delete(followRef);
      if (statsSnap.exists()) {
        const currentFollowers = Number(statsSnap.data().followersCount) || 0;
        if (currentFollowers > 0) {
          batch.update(statsRef, {
            followersCount: currentFollowers - 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      return false;
    }

    batch.set(followRef, {
      userId: params.currentUserId,
      targetUserId: params.targetUserId,
      targetAuthorName: safeAuthorName,
      createdAt: serverTimestamp(),
    });

    if (statsSnap.exists()) {
      const currentFollowers = Number(statsSnap.data().followersCount) || 0;
      batch.update(statsRef, {
        followersCount: currentFollowers + 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(statsRef, {
        userId: params.targetUserId,
        displayName: safeAuthorName,
        followersCount: 1,
        weeklyScore: 0,
        weeklySessions: 0,
        publishedRoutinesCount: 0,
        totalLikes: 0,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, followPath);
    throw error;
  }
}

export async function submitRoutineReport(params: {
  routine: ExploreRoutineDoc;
  reporterId: string;
  reporterName: string;
  reason: RoutineReportReason;
  details?: string;
}): Promise<string> {
  const path = 'routineReports';
  try {
    const payload: Record<string, unknown> = {
      routineId: params.routine.id,
      routineTitle: params.routine.title.trim().slice(0, 120),
      routineAuthorId: params.routine.userId,
      routineAuthorName: formatPrivacyAuthorName(params.routine.authorName).slice(0, 100),
      reporterId: params.reporterId,
      reporterName: formatPrivacyAuthorName(params.reporterName).slice(0, 100),
      reason: params.reason,
      status: 'inceleniyor',
      createdAt: serverTimestamp(),
    };
    const trimmedDetails = (params.details || '').trim().slice(0, 400);
    if (trimmedDetails) {
      payload.details = trimmedDetails;
    }

    const docRef = await addDoc(collection(db, path), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function syncCurrentUserCommunityStats(params: {
  userId: string;
  displayName: string;
  weeklySessions: number;
  publishedRoutines: ExploreRoutineDoc[];
}): Promise<void> {
  const statsRef = doc(db, 'communityStats', params.userId);
  const path = `communityStats/${params.userId}`;
  const myPublished = params.publishedRoutines.filter(
    (r) => r.userId === params.userId
  );
  const totalLikes = myPublished.reduce(
    (sum, r) => sum + (Number(r.likesCount) || 0),
    0
  );
  const safeSessions = Math.max(0, Math.min(1000, Math.round(params.weeklySessions)));
  const weeklyScore =
    safeSessions * 15 + myPublished.length * 20 + totalLikes * 5;
  const safeName = formatPrivacyAuthorName(params.displayName).slice(0, 100);

  try {
    const snap = await getDoc(statsRef);
    if (snap.exists()) {
      await setDoc(
        statsRef,
        {
          userId: params.userId,
          displayName: safeName,
          weeklyScore,
          weeklySessions: safeSessions,
          publishedRoutinesCount: myPublished.length,
          totalLikes,
          isPublic: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(statsRef, {
        userId: params.userId,
        displayName: safeName,
        followersCount: 0,
        weeklyScore,
        weeklySessions: safeSessions,
        publishedRoutinesCount: myPublished.length,
        totalLikes,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Arka plan liderlik senkronizasyonu başarısız olursa Keşfet akışını kesmez.
  }
}
