import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ChallengeBadgeTier,
  ChallengeMetricType,
  ChallengeParticipantDoc,
  MonthlyChallengeDoc,
} from '../types/fitness';
import { formatPrivacyAuthorName } from '../utils/exploreHelpers';
import {
  computeChallengeProgress,
  isCuratedChallengeId,
} from '../utils/monthlyChallenges';
import { isLikelyOfflineError } from '../utils/offlineMutationQueue';

export async function joinMonthlyChallengeBatch(params: {
  challenge: MonthlyChallengeDoc;
  userId: string;
  displayName: string;
  currentValue: number;
}): Promise<ChallengeParticipantDoc> {
  const challengeId = params.challenge.challengeId;
  const challengeRef = doc(db, 'monthlyChallenges', challengeId);
  const participantRef = doc(
    db,
    'monthlyChallenges',
    challengeId,
    'participants',
    params.userId
  );
  const participantPath = `monthlyChallenges/${challengeId}/participants/${params.userId}`;
  const safeName = formatPrivacyAuthorName(params.displayName).slice(0, 100);
  const progress = computeChallengeProgress(
    params.challenge.targetValue,
    params.currentValue
  );

  try {
    const [challengeSnap, participantSnap] = await Promise.all([
      getDoc(challengeRef),
      getDoc(participantRef),
    ]);

    if (participantSnap.exists()) {
      const existing = participantSnap.data() as ChallengeParticipantDoc;
      return {
        ...existing,
        id: participantSnap.id,
      };
    }

    const batch = writeBatch(db);
    const completedDelta = progress.isCompleted ? 1 : 0;

    if (!challengeSnap.exists()) {
      if (!isCuratedChallengeId(challengeId)) {
        throw new Error('Challenge not found.');
      }
      batch.set(challengeRef, {
        challengeId,
        monthKey: params.challenge.monthKey,
        title: params.challenge.title.slice(0, 120),
        description: params.challenge.description.slice(0, 300),
        metricType: params.challenge.metricType,
        targetValue: params.challenge.targetValue,
        unitLabel: params.challenge.unitLabel.slice(0, 24),
        badgeId: params.challenge.badgeId.slice(0, 64),
        badgeTitle: params.challenge.badgeTitle.slice(0, 80),
        badgeTier: params.challenge.badgeTier,
        participantsCount: 1,
        completedCount: completedDelta,
        isActive: true,
        createdBy: params.userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevData = challengeSnap.data() as {
        participantsCount?: number;
        completedCount?: number;
      };
      const prevParticipants = Math.max(
        0,
        Number(prevData.participantsCount) || 0
      );
      const prevCompleted = Math.max(0, Number(prevData.completedCount) || 0);
      batch.update(challengeRef, {
        participantsCount: prevParticipants + 1,
        completedCount: prevCompleted + completedDelta,
        updatedAt: serverTimestamp(),
      });
    }

    const participantPayload: Record<string, unknown> = {
      challengeId,
      userId: params.userId,
      displayName: safeName,
      monthKey: params.challenge.monthKey,
      currentValue: progress.currentValue,
      targetValue: params.challenge.targetValue,
      progressPct: progress.progressPct,
      isCompleted: progress.isCompleted,
      badgeTitle: params.challenge.badgeTitle.slice(0, 80),
      badgeTier: params.challenge.badgeTier,
      cheersCount: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (progress.isCompleted) {
      participantPayload.completedAt = serverTimestamp();
    }

    batch.set(participantRef, participantPayload);
    await batch.commit();

    return {
      id: params.userId,
      challengeId,
      userId: params.userId,
      displayName: safeName,
      monthKey: params.challenge.monthKey,
      currentValue: progress.currentValue,
      targetValue: params.challenge.targetValue,
      progressPct: progress.progressPct,
      isCompleted: progress.isCompleted,
      badgeTitle: params.challenge.badgeTitle,
      badgeTier: params.challenge.badgeTier,
      cheersCount: 0,
    };
  } catch (err) {
    if (isLikelyOfflineError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, participantPath);
  }
}

export async function leaveMonthlyChallengeBatch(params: {
  challengeId: string;
  userId: string;
}): Promise<void> {
  const challengeRef = doc(db, 'monthlyChallenges', params.challengeId);
  const participantRef = doc(
    db,
    'monthlyChallenges',
    params.challengeId,
    'participants',
    params.userId
  );
  const participantPath = `monthlyChallenges/${params.challengeId}/participants/${params.userId}`;

  try {
    const [challengeSnap, participantSnap] = await Promise.all([
      getDoc(challengeRef),
      getDoc(participantRef),
    ]);

    if (!participantSnap.exists()) return;

    const existingParticipant = participantSnap.data() as {
      isCompleted?: boolean;
    };
    const wasCompleted = Boolean(existingParticipant.isCompleted);

    const batch = writeBatch(db);
    batch.delete(participantRef);

    if (challengeSnap.exists()) {
      const challengeData = challengeSnap.data() as {
        participantsCount?: number;
        completedCount?: number;
      };
      const prevParticipants = Math.max(
        0,
        Number(challengeData.participantsCount) || 0
      );
      const prevCompleted = Math.max(
        0,
        Number(challengeData.completedCount) || 0
      );
      batch.update(challengeRef, {
        participantsCount: Math.max(0, prevParticipants - 1),
        completedCount: wasCompleted
          ? Math.max(0, prevCompleted - 1)
          : prevCompleted,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    if (isLikelyOfflineError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, participantPath);
  }
}

export async function syncChallengeParticipantProgressBatch(params: {
  challenge: MonthlyChallengeDoc;
  userId: string;
  displayName: string;
  currentValue: number;
}): Promise<void> {
  const challengeId = params.challenge.challengeId;
  const challengeRef = doc(db, 'monthlyChallenges', challengeId);
  const participantRef = doc(
    db,
    'monthlyChallenges',
    challengeId,
    'participants',
    params.userId
  );
  const participantPath = `monthlyChallenges/${challengeId}/participants/${params.userId}`;
  const safeName = formatPrivacyAuthorName(params.displayName).slice(0, 100);

  try {
    const [challengeSnap, participantSnap] = await Promise.all([
      getDoc(challengeRef),
      getDoc(participantRef),
    ]);
    if (!participantSnap.exists()) return;

    const existing = participantSnap.data() as ChallengeParticipantDoc;
    const progress = computeChallengeProgress(
      params.challenge.targetValue,
      params.currentValue
    );

    const nextIsCompleted = existing.isCompleted || progress.isCompleted;
    const nextProgressPct = nextIsCompleted ? 100 : progress.progressPct;
    const nextCurrentValue = Math.max(
      Number(existing.currentValue) || 0,
      progress.currentValue
    );

    const hasChange =
      nextCurrentValue !== (Number(existing.currentValue) || 0) ||
      nextProgressPct !== (Number(existing.progressPct) || 0) ||
      nextIsCompleted !== Boolean(existing.isCompleted) ||
      safeName !== existing.displayName;

    if (!hasChange) return;

    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      displayName: safeName,
      currentValue: nextCurrentValue,
      progressPct: nextProgressPct,
      isCompleted: nextIsCompleted,
      updatedAt: serverTimestamp(),
    };

    const newlyCompleted = !existing.isCompleted && nextIsCompleted;
    if (newlyCompleted) {
      updatePayload.completedAt = serverTimestamp();
    }

    batch.update(participantRef, updatePayload);

    if (newlyCompleted && challengeSnap.exists()) {
      const challengeData = challengeSnap.data() as {
        completedCount?: number;
      };
      const prevCompleted = Math.max(
        0,
        Number(challengeData.completedCount) || 0
      );
      batch.update(challengeRef, {
        completedCount: prevCompleted + 1,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    if (isLikelyOfflineError(err)) throw err;
    handleFirestoreError(err, OperationType.UPDATE, participantPath);
  }
}

export async function cheerChallengeParticipantBatch(params: {
  challengeId: string;
  targetUserId: string;
  senderId: string;
  senderName: string;
}): Promise<boolean> {
  if (!params.targetUserId || params.targetUserId === params.senderId) {
    return false;
  }

  const participantRef = doc(
    db,
    'monthlyChallenges',
    params.challengeId,
    'participants',
    params.targetUserId
  );
  const cheerRef = doc(
    db,
    'monthlyChallenges',
    params.challengeId,
    'participants',
    params.targetUserId,
    'cheers',
    params.senderId
  );
  const cheerPath = `monthlyChallenges/${params.challengeId}/participants/${params.targetUserId}/cheers/${params.senderId}`;
  const safeSender = formatPrivacyAuthorName(params.senderName).slice(0, 100);

  try {
    const [participantSnap, cheerSnap] = await Promise.all([
      getDoc(participantRef),
      getDoc(cheerRef),
    ]);
    if (!participantSnap.exists() || cheerSnap.exists()) {
      return false;
    }

    const prevCheers = Math.max(
      0,
      Number((participantSnap.data() as { cheersCount?: number }).cheersCount) || 0
    );

    const batch = writeBatch(db);
    batch.set(cheerRef, {
      challengeId: params.challengeId,
      targetUserId: params.targetUserId,
      senderId: params.senderId,
      senderName: safeSender,
      createdAt: serverTimestamp(),
    });
    batch.update(participantRef, {
      cheersCount: prevCheers + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (err) {
    if (isLikelyOfflineError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, cheerPath);
  }
}

export async function createCustomMonthlyChallenge(params: {
  adminUserId: string;
  monthKey: string;
  title: string;
  description: string;
  metricType: ChallengeMetricType;
  targetValue: number;
  unitLabel: string;
  badgeTitle: string;
  badgeTier: ChallengeBadgeTier;
}): Promise<string> {
  const challengeId = `${params.monthKey}_custom_${Date.now()}`;
  const path = `monthlyChallenges/${challengeId}`;

  try {
    await setDoc(doc(db, 'monthlyChallenges', challengeId), {
      challengeId,
      monthKey: params.monthKey,
      title: params.title.trim().slice(0, 120),
      description: params.description.trim().slice(0, 300),
      metricType: params.metricType,
      targetValue: Math.max(1, Math.min(1000000, Math.round(params.targetValue))),
      unitLabel: params.unitLabel.trim().slice(0, 24),
      badgeId: `custom_${Date.now()}`,
      badgeTitle: params.badgeTitle.trim().slice(0, 80),
      badgeTier: params.badgeTier,
      participantsCount: 0,
      completedCount: 0,
      isActive: true,
      createdBy: params.adminUserId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return challengeId;
  } catch (err) {
    if (isLikelyOfflineError(err)) throw err;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
