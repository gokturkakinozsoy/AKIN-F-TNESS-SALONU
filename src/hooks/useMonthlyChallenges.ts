import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useOptionalGymStatus } from '../contexts/GymStatusContext';
import {
  cheerChallengeParticipantBatch,
  createCustomMonthlyChallenge,
  joinMonthlyChallengeBatch,
  leaveMonthlyChallengeBatch,
  syncChallengeParticipantProgressBatch,
} from '../services/challengeService';
import type {
  ChallengeBadgeTier,
  ChallengeMetricType,
  ChallengeParticipantDoc,
  GymCheckInDoc,
  MonthlyChallengeDoc,
  WorkoutLogDoc,
} from '../types/fitness';
import { formatPrivacyAuthorName } from '../utils/exploreHelpers';
import { getTurkeyDateStr } from '../utils/membershipHelpers';
import {
  computeChallengeProgress,
  computeUserChallengeMetricValue,
  getCurrentMonthKey,
  getRemainingDaysInMonth,
  mergeMonthlyChallenges,
  sortChallengeParticipants,
} from '../utils/monthlyChallenges';
import {
  getCachedOfflineMutations,
  isLikelyOfflineError,
  subscribeOfflineMutations,
  type OfflineMutationItem,
} from '../utils/offlineMutationQueue';
import { notifyToast } from '../utils/toast';
import { useFirestoreCollectionQuery } from './useFirestoreSubscriptionQuery';

interface LocalChallengeStore {
  joinedIds: string[];
  cheeredKeys: string[];
  customChallenges: MonthlyChallengeDoc[];
}

const EMPTY_LOCAL_STORE: LocalChallengeStore = {
  joinedIds: [],
  cheeredKeys: [],
  customChallenges: [],
};

function getLocalStoreKey(uid: string, monthKey: string): string {
  return `akin_challenges_local_${uid}_${monthKey}`;
}

function readLocalStore(uid: string | null | undefined, monthKey: string): LocalChallengeStore {
  if (!uid || typeof window === 'undefined') return EMPTY_LOCAL_STORE;
  try {
    const raw = window.localStorage.getItem(getLocalStoreKey(uid, monthKey));
    if (!raw) return EMPTY_LOCAL_STORE;
    const parsed = JSON.parse(raw) as Partial<LocalChallengeStore>;
    return {
      joinedIds: Array.isArray(parsed.joinedIds) ? parsed.joinedIds : [],
      cheeredKeys: Array.isArray(parsed.cheeredKeys) ? parsed.cheeredKeys : [],
      customChallenges: Array.isArray(parsed.customChallenges)
        ? parsed.customChallenges
        : [],
    };
  } catch {
    return EMPTY_LOCAL_STORE;
  }
}

function writeLocalStore(
  uid: string | null | undefined,
  monthKey: string,
  next: LocalChallengeStore
): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLocalStoreKey(uid, monthKey), JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export interface ChallengeWithUserState {
  challenge: MonthlyChallengeDoc;
  isJoined: boolean;
  currentValue: number;
  targetValue: number;
  progressPct: number;
  isCompleted: boolean;
  myParticipant: ChallengeParticipantDoc | null;
}

export interface UseMonthlyChallengesOptions {
  currentUser: User | null;
  externalLogs?: WorkoutLogDoc[];
  externalCheckIns?: GymCheckInDoc[];
}

export function useMonthlyChallenges({
  currentUser,
  externalLogs,
  externalCheckIns,
}: UseMonthlyChallengesOptions) {
  const { t } = useTranslation();
  const gymStatus = useOptionalGymStatus();

  const todayStr = getTurkeyDateStr();
  const monthKey = getCurrentMonthKey(todayStr);
  const remainingDays = useMemo(() => getRemainingDaysInMonth(todayStr), [todayStr]);

  const uid = currentUser?.uid ?? null;
  const displayName = useMemo(
    () =>
      formatPrivacyAuthorName(
        currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Üye'
      ),
    [currentUser?.displayName, currentUser?.email]
  );

  const [localStore, setLocalStore] = useState<LocalChallengeStore>(() =>
    readLocalStore(uid, monthKey)
  );
  const [remoteJoinedMap, setRemoteJoinedMap] = useState<
    Record<string, ChallengeParticipantDoc>
  >({});
  const [activeCommunityId, setActiveCommunityId] = useState<string | null>(null);
  const [busyChallengeId, setBusyChallengeId] = useState<string | null>(null);
  const [busyCheerKey, setBusyCheerKey] = useState<string | null>(null);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setLocalStore(readLocalStore(uid, monthKey));
    setRemoteJoinedMap({});
  }, [uid, monthKey]);

  const updateLocalStore = useCallback(
    (updater: (prev: LocalChallengeStore) => LocalChallengeStore) => {
      setLocalStore((prev) => {
        const next = updater(prev);
        writeLocalStore(uid, monthKey, next);
        return next;
      });
    },
    [uid, monthKey]
  );

  // Aktif aylık challenge'lar (Firestore + curated defaults + local offline custom)
  const {
    data: remoteChallenges,
    isLoading: challengesLoading,
    error: challengesError,
  } = useFirestoreCollectionQuery<MonthlyChallengeDoc>({
    queryKey: ['monthlyChallenges', monthKey],
    firestorePath: 'monthlyChallenges',
    silentError: true,
    buildQuery: () =>
      query(
        collection(db, 'monthlyChallenges'),
        where('isActive', '==', true),
        where('monthKey', '==', monthKey)
      ),
    mapSnapshot: (snapshot) => {
      const list: MonthlyChallengeDoc[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Omit<MonthlyChallengeDoc, 'id'>;
        list.push({ id: docSnap.id, ...data });
      });
      return list;
    },
  });

  useEffect(() => {
    if (challengesError && !isLikelyOfflineError(challengesError)) {
      handleFirestoreError(challengesError, OperationType.LIST, 'monthlyChallenges');
    }
  }, [challengesError]);

  // Kullanıcının antrenman kayıtları (externalLogs verilmediyse paylaşılan subscription + offline kuyruk kullan)
  const shouldSubscribeLogs = Boolean(uid && !externalLogs);
  const { data: subscribedRemoteLogs } =
    useFirestoreCollectionQuery<WorkoutLogDoc>({
      queryKey: ['workoutLogs', uid || 'guest'],
      firestorePath: uid ? `users/${uid}/workoutLogs` : 'users/guest/workoutLogs',
      enabled: shouldSubscribeLogs,
      silentError: true,
      buildQuery: () =>
        query(
          collection(db, `users/${uid || 'guest'}/workoutLogs`),
          where('userId', '==', uid || 'guest')
        ),
      mapSnapshot: (snapshot) => {
        const list: WorkoutLogDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<WorkoutLogDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        return list;
      },
    });

  const [allMutations, setAllMutations] = useState<OfflineMutationItem[]>(() =>
    uid ? getCachedOfflineMutations(uid) : []
  );

  useEffect(() => {
    if (!uid || externalLogs) {
      setAllMutations([]);
      return;
    }
    return subscribeOfflineMutations(uid, setAllMutations);
  }, [uid, externalLogs]);

  const effectiveLogs = useMemo<WorkoutLogDoc[]>(() => {
    if (externalLogs) return externalLogs;
    if (!uid) return [];
    const workoutMutations = allMutations.filter(
      (item) => item.collection === 'workoutLogs'
    );
    const pendingDeletes = new Set(
      workoutMutations.filter((m) => m.action === 'delete').map((m) => m.docId)
    );
    const visibleRemote = subscribedRemoteLogs.filter(
      (l) => !pendingDeletes.has(l.id)
    );
    const remoteIds = new Set(visibleRemote.map((l) => l.id));
    const pendingCreates: WorkoutLogDoc[] = workoutMutations
      .filter(
        (
          item
        ): item is Extract<
          OfflineMutationItem,
          { collection: 'workoutLogs'; action: 'create' }
        > =>
          item.collection === 'workoutLogs' &&
          item.action === 'create' &&
          !remoteIds.has(item.docId)
      )
      .map((item) => ({
        id: item.docId,
        userId: item.userId,
        routineId: item.payload.routineId,
        routineTitle: item.payload.routineTitle,
        category: item.payload.category,
        muscleGroup: item.payload.muscleGroup,
        completedSets: item.payload.completedSets,
        weightKg: item.payload.weightKg,
        durationMin: item.payload.durationMin,
        performedDate: item.payload.performedDate,
        notes: item.payload.notes,
        createdAt: { seconds: Math.floor(item.queuedAt / 1000) },
      }));
    return [...pendingCreates, ...visibleRemote];
  }, [externalLogs, uid, allMutations, subscribedRemoteLogs]);

  const effectiveCheckIns = useMemo<GymCheckInDoc[]>(() => {
    if (externalCheckIns) return externalCheckIns;
    return gymStatus?.membershipData.checkIns ?? [];
  }, [externalCheckIns, gymStatus?.membershipData.checkIns]);

  const challenges = useMemo(() => {
    const merged = mergeMonthlyChallenges(
      [...remoteChallenges, ...localStore.customChallenges],
      monthKey
    );
    return merged.map((ch) => {
      const hasRemote = remoteChallenges.some(
        (r) => (r.challengeId || r.id) === ch.challengeId
      );
      const localJoined = localStore.joinedIds.includes(ch.challengeId);
      const remoteJoined = Boolean(remoteJoinedMap[ch.challengeId]);
      if (!hasRemote && localJoined && !remoteJoined) {
        const val = computeUserChallengeMetricValue(
          ch.metricType,
          monthKey,
          effectiveLogs,
          effectiveCheckIns
        );
        const prog = computeChallengeProgress(ch.targetValue, val);
        return {
          ...ch,
          participantsCount: Math.max(1, ch.participantsCount),
          completedCount: prog.isCompleted
            ? Math.max(1, ch.completedCount)
            : ch.completedCount,
        };
      }
      return ch;
    });
  }, [
    remoteChallenges,
    localStore.customChallenges,
    localStore.joinedIds,
    remoteJoinedMap,
    monthKey,
    effectiveLogs,
    effectiveCheckIns,
  ]);

  const challengeIdsKey = challenges.map((c) => c.challengeId).join('|');

  // Kullanıcının Firestore'daki aktif katılımlarını ilk yüklemede oku
  useEffect(() => {
    if (!uid || !challengeIdsKey) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const targetIds = challengeIdsKey.split('|').filter(Boolean);
    let cancelled = false;
    const loadMyParticipants = async () => {
      const entries = await Promise.all(
        targetIds.map(async (cid) => {
          try {
            const snap = await getDoc(
              doc(db, 'monthlyChallenges', cid, 'participants', uid)
            );
            if (!snap.exists()) return null;
            const data = snap.data() as Omit<ChallengeParticipantDoc, 'id'>;
            return {
              challengeId: cid,
              doc: { id: snap.id, ...data } as ChallengeParticipantDoc,
            };
          } catch {
            return null;
          }
        })
      );
      if (cancelled) return;
      const nextMap: Record<string, ChallengeParticipantDoc> = {};
      for (const entry of entries) {
        if (entry) {
          nextMap[entry.challengeId] = entry.doc;
        }
      }
      setRemoteJoinedMap(nextMap);
    };

    void loadMyParticipants();
    return () => {
      cancelled = true;
    };
  }, [uid, challengeIdsKey]);

  // Mikro topluluk: seçilen challenge'ın katılımcı listesi
  const activeCommunityPath = activeCommunityId
    ? `monthlyChallenges/${activeCommunityId}/participants`
    : 'monthlyChallenges/none/participants';

  const {
    data: remoteCommunityParticipants,
    isLoading: communityLoading,
  } = useFirestoreCollectionQuery<ChallengeParticipantDoc>({
    queryKey: ['challengeParticipants', activeCommunityId || 'none'],
    firestorePath: activeCommunityPath,
    enabled: Boolean(activeCommunityId),
    silentError: true,
    buildQuery: () =>
      query(
        collection(
          db,
          'monthlyChallenges',
          activeCommunityId || 'none',
          'participants'
        ),
        orderBy('progressPct', 'desc')
      ),
    mapSnapshot: (snapshot) => {
      const list: ChallengeParticipantDoc[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Omit<ChallengeParticipantDoc, 'id'>;
        list.push({ id: docSnap.id, ...data });
      });
      return list;
    },
  });

  // Challenge kartları + kullanıcının güncel ilerlemesi ve rozeti
  const items = useMemo<ChallengeWithUserState[]>(() => {
    return challenges.map((challenge) => {
      const liveValue = uid
        ? computeUserChallengeMetricValue(
            challenge.metricType,
            monthKey,
            effectiveLogs,
            effectiveCheckIns
          )
        : 0;
      const liveProg = computeChallengeProgress(challenge.targetValue, liveValue);

      const remotePart = remoteJoinedMap[challenge.challengeId];
      const localJoined = localStore.joinedIds.includes(challenge.challengeId);
      const isJoined = Boolean(remotePart || (uid && localJoined));

      const mergedValue = Math.max(
        liveProg.currentValue,
        Number(remotePart?.currentValue) || 0
      );
      const mergedProg = computeChallengeProgress(
        challenge.targetValue,
        mergedValue
      );
      const isCompleted = Boolean(
        remotePart?.isCompleted || mergedProg.isCompleted
      );
      const progressPct = isCompleted ? 100 : mergedProg.progressPct;

      const myParticipant: ChallengeParticipantDoc | null =
        isJoined && uid
          ? {
              id: uid,
              challengeId: challenge.challengeId,
              userId: uid,
              displayName: remotePart?.displayName || displayName,
              monthKey,
              currentValue: mergedProg.currentValue,
              targetValue: challenge.targetValue,
              progressPct,
              isCompleted,
              badgeTitle: challenge.badgeTitle,
              badgeTier: challenge.badgeTier,
              cheersCount: remotePart?.cheersCount ?? 0,
            }
          : null;

      return {
        challenge,
        isJoined,
        currentValue: mergedProg.currentValue,
        targetValue: challenge.targetValue,
        progressPct,
        isCompleted,
        myParticipant,
      };
    });
  }, [
    challenges,
    uid,
    monthKey,
    effectiveLogs,
    effectiveCheckIns,
    remoteJoinedMap,
    localStore.joinedIds,
    displayName,
  ]);

  // Katılınan challenge'larda antrenman/check-in artışı olunca Firestore ilerlemesini senkronize et
  const lastSyncRef = useRef<Record<string, string>>({});
  useEffect(() => {
    if (!uid) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    for (const item of items) {
      if (!item.isJoined) continue;
      const remotePart = remoteJoinedMap[item.challenge.challengeId];
      if (!remotePart) continue;

      const signature = `${item.currentValue}:${item.isCompleted ? 1 : 0}`;
      const remoteSignature = `${Number(remotePart.currentValue) || 0}:${
        remotePart.isCompleted ? 1 : 0
      }`;

      if (
        signature !== remoteSignature &&
        lastSyncRef.current[item.challenge.challengeId] !== signature
      ) {
        lastSyncRef.current[item.challenge.challengeId] = signature;
        void syncChallengeParticipantProgressBatch({
          challenge: item.challenge,
          userId: uid,
          displayName,
          currentValue: item.currentValue,
        })
          .then(() => {
            setRemoteJoinedMap((prev) => ({
              ...prev,
              [item.challenge.challengeId]: {
                ...(prev[item.challenge.challengeId] || item.myParticipant!),
                currentValue: item.currentValue,
                progressPct: item.progressPct,
                isCompleted: item.isCompleted,
              },
            }));
          })
          .catch(() => {
            // Çevrimdışıysa sessizce yerel hesaplamadan devam et
          });
      }
    }
  }, [uid, items, remoteJoinedMap, displayName]);

  // Seçili challenge'ın mikro topluluk katılımcıları (Firestore + kendi güncel ilerlememiz)
  const communityParticipants = useMemo(() => {
    if (!activeCommunityId) return [];
    const byUser = new Map<string, ChallengeParticipantDoc>();
    for (const p of remoteCommunityParticipants) {
      byUser.set(p.userId, p);
    }
    const activeItem = items.find(
      (i) => i.challenge.challengeId === activeCommunityId
    );
    if (activeItem?.isJoined && activeItem.myParticipant) {
      const existing = byUser.get(activeItem.myParticipant.userId);
      byUser.set(activeItem.myParticipant.userId, {
        ...(existing || {}),
        ...activeItem.myParticipant,
        cheersCount: existing?.cheersCount ?? activeItem.myParticipant.cheersCount,
      });
    }
    return sortChallengeParticipants(Array.from(byUser.values()));
  }, [activeCommunityId, remoteCommunityParticipants, items]);

  const earnedBadges = useMemo(() => {
    return items.filter((item) => item.isJoined && item.isCompleted);
  }, [items]);

  const handleJoinChallenge = useCallback(
    async (item: ChallengeWithUserState) => {
      setActionError('');
      if (!uid) {
        setActionError(t('challenges.loginRequiredAction'));
        return;
      }

      const cid = item.challenge.challengeId;
      setBusyChallengeId(cid);

      const currentValue = computeUserChallengeMetricValue(
        item.challenge.metricType,
        monthKey,
        effectiveLogs,
        effectiveCheckIns
      );
      const progress = computeChallengeProgress(
        item.challenge.targetValue,
        currentValue
      );

      // İyimser yerel kayıt (çevrimdışı ve anlık UI tepkisi için)
      updateLocalStore((prev) => ({
        ...prev,
        joinedIds: prev.joinedIds.includes(cid)
          ? prev.joinedIds
          : [...prev.joinedIds, cid],
      }));

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          notifyToast.success(t('challenges.joinedLocalToast'));
          return;
        }
        const participant = await joinMonthlyChallengeBatch({
          challenge: item.challenge,
          userId: uid,
          displayName,
          currentValue,
        });
        setRemoteJoinedMap((prev) => ({
          ...prev,
          [cid]: participant,
        }));
        notifyToast.success(
          progress.isCompleted
            ? t('challenges.badgeUnlockedToast', {
                badge: item.challenge.badgeTitle,
              })
            : t('challenges.joinedToast')
        );
      } catch (err) {
        if (isLikelyOfflineError(err)) {
          notifyToast.success(t('challenges.joinedLocalToast'));
        } else {
          updateLocalStore((prev) => ({
            ...prev,
            joinedIds: prev.joinedIds.filter((id) => id !== cid),
          }));
          setActionError(t('challenges.actionError'));
        }
      } finally {
        setBusyChallengeId(null);
      }
    },
    [
      uid,
      monthKey,
      effectiveLogs,
      effectiveCheckIns,
      displayName,
      updateLocalStore,
      t,
    ]
  );

  const handleLeaveChallenge = useCallback(
    async (challengeId: string) => {
      if (!uid) return;
      setActionError('');
      setBusyChallengeId(challengeId);

      updateLocalStore((prev) => ({
        ...prev,
        joinedIds: prev.joinedIds.filter((id) => id !== challengeId),
      }));
      setRemoteJoinedMap((prev) => {
        const next = { ...prev };
        delete next[challengeId];
        return next;
      });

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          notifyToast.info(t('challenges.leftToast'));
          return;
        }
        await leaveMonthlyChallengeBatch({ challengeId, userId: uid });
        notifyToast.info(t('challenges.leftToast'));
      } catch (err) {
        if (!isLikelyOfflineError(err)) {
          setActionError(t('challenges.actionError'));
        }
      } finally {
        setBusyChallengeId(null);
      }
    },
    [uid, updateLocalStore, t]
  );

  const handleCheerParticipant = useCallback(
    async (challengeId: string, targetUserId: string) => {
      setActionError('');
      if (!uid) {
        setActionError(t('challenges.loginRequiredAction'));
        return;
      }
      if (uid === targetUserId) return;

      const cheerKey = `${challengeId}:${targetUserId}`;
      if (localStore.cheeredKeys.includes(cheerKey)) return;

      setBusyCheerKey(cheerKey);
      updateLocalStore((prev) => ({
        ...prev,
        cheeredKeys: prev.cheeredKeys.includes(cheerKey)
          ? prev.cheeredKeys
          : [...prev.cheeredKeys, cheerKey],
      }));

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          notifyToast.success(t('challenges.cheeredToast'));
          return;
        }
        await cheerChallengeParticipantBatch({
          challengeId,
          targetUserId,
          senderId: uid,
          senderName: displayName,
        });
        notifyToast.success(t('challenges.cheeredToast'));
      } catch (err) {
        if (!isLikelyOfflineError(err)) {
          updateLocalStore((prev) => ({
            ...prev,
            cheeredKeys: prev.cheeredKeys.filter((k) => k !== cheerKey),
          }));
          setActionError(t('challenges.actionError'));
        }
      } finally {
        setBusyCheerKey(null);
      }
    },
    [uid, localStore.cheeredKeys, displayName, updateLocalStore, t]
  );

  const handleCreateCustomChallenge = useCallback(
    async (input: {
      title: string;
      description: string;
      metricType: ChallengeMetricType;
      targetValue: number;
      unitLabel: string;
      badgeTitle: string;
      badgeTier: ChallengeBadgeTier;
    }): Promise<boolean> => {
      if (!uid) return false;
      setActionError('');
      setCreatingCustom(true);

      const fallbackId = `${monthKey}_custom_${Date.now()}`;
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          updateLocalStore((prev) => ({
            ...prev,
            customChallenges: [
              ...prev.customChallenges,
              {
                id: fallbackId,
                challengeId: fallbackId,
                monthKey,
                title: input.title.trim(),
                description: input.description.trim(),
                metricType: input.metricType,
                targetValue: Math.max(1, Math.round(input.targetValue)),
                unitLabel: input.unitLabel.trim(),
                badgeId: `custom_${Date.now()}`,
                badgeTitle: input.badgeTitle.trim(),
                badgeTier: input.badgeTier,
                participantsCount: 0,
                completedCount: 0,
                isActive: true,
                createdBy: uid,
              },
            ],
          }));
          notifyToast.success(t('challenges.customCreatedToast'));
          return true;
        }

        await createCustomMonthlyChallenge({
          adminUserId: uid,
          monthKey,
          ...input,
        });
        notifyToast.success(t('challenges.customCreatedToast'));
        return true;
      } catch (err) {
        if (isLikelyOfflineError(err)) {
          updateLocalStore((prev) => ({
            ...prev,
            customChallenges: [
              ...prev.customChallenges,
              {
                id: fallbackId,
                challengeId: fallbackId,
                monthKey,
                title: input.title.trim(),
                description: input.description.trim(),
                metricType: input.metricType,
                targetValue: Math.max(1, Math.round(input.targetValue)),
                unitLabel: input.unitLabel.trim(),
                badgeId: `custom_${Date.now()}`,
                badgeTitle: input.badgeTitle.trim(),
                badgeTier: input.badgeTier,
                participantsCount: 0,
                completedCount: 0,
                isActive: true,
                createdBy: uid,
              },
            ],
          }));
          notifyToast.success(t('challenges.customCreatedToast'));
          return true;
        }
        setActionError(t('challenges.actionError'));
        return false;
      } finally {
        setCreatingCustom(false);
      }
    },
    [uid, monthKey, updateLocalStore, t]
  );

  return {
    monthKey,
    remainingDays,
    loading: challengesLoading,
    items,
    earnedBadges,
    activeCommunityId,
    setActiveCommunityId,
    communityParticipants,
    communityLoading,
    cheeredKeys: localStore.cheeredKeys,
    busyChallengeId,
    busyCheerKey,
    creatingCustom,
    actionError,
    setActionError,
    handleJoinChallenge,
    handleLeaveChallenge,
    handleCheerParticipant,
    handleCreateCustomChallenge,
  };
}
