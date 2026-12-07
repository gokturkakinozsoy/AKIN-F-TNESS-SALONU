import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { EQUIPMENT_LIST } from '../data/equipment';
import { toggleRoutineLikeBatch } from '../services/userAccountService';
import {
  deleteRoutineReviewBatch,
  submitRoutineReport,
  submitRoutineReviewBatch,
  syncCurrentUserCommunityStats,
  toggleFollowAuthorBatch,
} from '../services/communityService';
import type {
  CommunityStatsDoc,
  ExploreRoutineDoc,
  RoutineReportReason,
  RoutineReviewDoc,
} from '../types/fitness';
import {
  buildWeeklyCommunityLeaderboard,
  computeAverageRating,
  inferRoutineGoal,
  matchesDurationFilter,
  type CategoryFilter,
  type DurationFilter,
  type ExploreGoalFilter,
  type SortOption,
} from '../utils/exploreHelpers';
import { notifyToast } from '../utils/toast';
import {
  buildExploreSearchParams,
  DEFAULT_EXPLORE_QUERY_STATE,
  matchesRoutineMuscleFilter,
  parseExploreSearchParams,
  type ExploreQueryState,
  type MuscleFilter,
} from '../utils/urlQuerySync';
import { useFirestoreCollectionQuery } from './useFirestoreSubscriptionQuery';

export const EXPLORE_PAGE_SIZE = 12;

export function useExploreRoutines(
  currentUser: User | null,
  initialRoutineId?: string
) {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const queryState = useMemo(
    () => parseExploreSearchParams(searchParams),
    [searchParams]
  );
  const [searchQuery, setSearchQueryState] = useState(queryState.q);

  useEffect(() => {
    setSearchQueryState(queryState.q);
  }, [queryState.q]);

  useEffect(() => {
    const syncSearchOnPopState = () => {
      const nextQ = new URLSearchParams(window.location.search).get('q') ?? '';
      setSearchQueryState(nextQ);
    };
    window.addEventListener('popstate', syncSearchOnPopState);
    return () => window.removeEventListener('popstate', syncSearchOnPopState);
  }, []);

  const selectedCategory = queryState.category;
  const selectedGoal = queryState.goal;
  const selectedMuscle = queryState.muscle;
  const selectedDuration = queryState.duration;
  const selectedEquipment = queryState.equipment;
  const onlyFollowing = queryState.following;
  const sortBy = queryState.sort;

  const updateQueryParams = useCallback(
    (patch: Partial<ExploreQueryState>, options?: { replace?: boolean }) => {
      const liveSearch =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search)
          : searchParams;
      const liveState = parseExploreSearchParams(liveSearch);
      const nextState: ExploreQueryState = {
        ...liveState,
        ...patch,
      };
      const nextParams = buildExploreSearchParams(nextState);
      if (nextParams.toString() === liveSearch.toString()) return;
      setSearchParams(nextParams, { replace: options?.replace ?? false });
    },
    [searchParams, setSearchParams]
  );

  const setSearchQuery = useCallback(
    (value: string) => {
      setSearchQueryState(value);
      const hadQ = searchParams.has('q');
      const hasNextQ = value.trim().length > 0;
      updateQueryParams({ q: value }, { replace: hadQ && hasNextQ });
    },
    [searchParams, updateQueryParams]
  );

  const setSelectedCategory = useCallback(
    (category: CategoryFilter) => updateQueryParams({ category }),
    [updateQueryParams]
  );

  const setSelectedGoal = useCallback(
    (goal: ExploreGoalFilter) => updateQueryParams({ goal }),
    [updateQueryParams]
  );

  const setSelectedMuscle = useCallback(
    (muscle: MuscleFilter) => updateQueryParams({ muscle }),
    [updateQueryParams]
  );

  const setSelectedDuration = useCallback(
    (duration: DurationFilter) => updateQueryParams({ duration }),
    [updateQueryParams]
  );

  const setSelectedEquipment = useCallback(
    (equipment: string) => updateQueryParams({ equipment }),
    [updateQueryParams]
  );

  const setOnlyFollowing = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === 'function' ? next(onlyFollowing) : next;
      updateQueryParams({ following: resolved });
    },
    [onlyFollowing, updateQueryParams]
  );

  const setSortBy = useCallback(
    (sort: SortOption) => updateQueryParams({ sort }),
    [updateQueryParams]
  );

  const [selectedRoutine, setSelectedRoutine] =
    useState<ExploreRoutineDoc | null>(null);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [busyFollowId, setBusyFollowId] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  const [loginPromptRoutineId, setLoginPromptRoutineId] = useState<
    string | null
  >(null);
  const [globalLoginWarning, setGlobalLoginWarning] = useState('');
  const [pageLimit, setPageLimit] = useState(EXPLORE_PAGE_SIZE);
  const lastStatsSyncRef = useRef<string>('');

  const routinesQueryKey = ['exploreRoutines', pageLimit] as const;
  const likesQueryKey = ['likedRoutines', currentUser?.uid ?? 'anon'] as const;
  const followingQueryKey = [
    'followingAuthors',
    currentUser?.uid ?? 'anon',
  ] as const;

  const { data: routines, isLoading: loading } =
    useFirestoreCollectionQuery<ExploreRoutineDoc>({
      queryKey: routinesQueryKey,
      firestorePath: 'sharedRoutines',
      buildQuery: () =>
        query(
          collection(db, 'sharedRoutines'),
          where('status', '==', 'yayında'),
          limit(pageLimit)
        ),
      mapSnapshot: (snapshot) => {
        const list: ExploreRoutineDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<ExploreRoutineDoc, 'id'>;
          if (data.status === 'yayında') {
            list.push({
              id: docSnap.id,
              ...data,
              likesCount:
                typeof data.likesCount === 'number' ? data.likesCount : 0,
            });
          }
        });
        return list;
      },
    });

  const { data: communityStats } =
    useFirestoreCollectionQuery<CommunityStatsDoc>({
      queryKey: ['communityLeaderboardStats'],
      firestorePath: 'communityStats',
      silentError: true,
      buildQuery: () =>
        query(
          collection(db, 'communityStats'),
          where('isPublic', '==', true),
          limit(50)
        ),
      mapSnapshot: (snapshot) => {
        const list: CommunityStatsDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<CommunityStatsDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        return list;
      },
    });

  const uid = currentUser?.uid ?? '';
  const likesPath = uid ? `users/${uid}/likedRoutines` : '';
  const followingPath = uid ? `users/${uid}/following` : '';

  const { data: likedRoutineIds } = useFirestoreCollectionQuery<string>({
    queryKey: likesQueryKey,
    firestorePath: likesPath || 'likedRoutines',
    enabled: Boolean(currentUser),
    buildQuery: () =>
      query(collection(db, likesPath), where('userId', '==', uid)),
    mapSnapshot: (snapshot) => {
      const ids: string[] = [];
      snapshot.forEach((docSnap) => {
        ids.push(docSnap.id);
      });
      return ids;
    },
  });

  const { data: followingIds } = useFirestoreCollectionQuery<string>({
    queryKey: followingQueryKey,
    firestorePath: followingPath || 'following',
    enabled: Boolean(currentUser),
    buildQuery: () =>
      query(collection(db, followingPath), where('userId', '==', uid)),
    mapSnapshot: (snapshot) => {
      const ids: string[] = [];
      snapshot.forEach((docSnap) => {
        ids.push(docSnap.id);
      });
      return ids;
    },
  });

  const activeRoutineId = selectedRoutine?.id ?? '';
  const reviewsPath = activeRoutineId
    ? `sharedRoutines/${activeRoutineId}/reviews`
    : '';
  const { data: reviews, isLoading: reviewsLoading } =
    useFirestoreCollectionQuery<RoutineReviewDoc>({
      queryKey: ['routineReviews', activeRoutineId],
      firestorePath: reviewsPath || 'reviews',
      enabled: Boolean(activeRoutineId),
      silentError: true,
      buildQuery: () =>
        query(
          collection(db, reviewsPath),
          where('routineId', '==', activeRoutineId),
          limit(50)
        ),
      mapSnapshot: (snapshot) => {
        const list: RoutineReviewDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<RoutineReviewDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        list.sort(
          (a, b) =>
            (b.updatedAt?.seconds ?? b.createdAt?.seconds ?? 0) -
            (a.updatedAt?.seconds ?? a.createdAt?.seconds ?? 0)
        );
        return list;
      },
    });

  const { data: deepLinkedRoutine } = useQuery<ExploreRoutineDoc | null>({
    queryKey: ['exploreRoutineById', initialRoutineId ?? ''],
    enabled: Boolean(initialRoutineId),
    queryFn: async () => {
      if (!initialRoutineId) return null;
      const snap = await getDoc(doc(db, 'sharedRoutines', initialRoutineId));
      if (!snap.exists()) return null;
      const data = snap.data() as Omit<ExploreRoutineDoc, 'id'>;
      if (data.status !== 'yayında') return null;
      return {
        id: snap.id,
        ...data,
        likesCount: typeof data.likesCount === 'number' ? data.likesCount : 0,
      };
    },
  });

  useEffect(() => {
    if (!currentUser) {
      if (onlyFollowing) {
        const nextParams = buildExploreSearchParams({
          ...queryState,
          following: false,
        });
        setSearchParams(nextParams, { replace: true });
      }
      return;
    }
    setLoginPromptRoutineId(null);
    setGlobalLoginWarning('');
  }, [currentUser, onlyFollowing, queryState, setSearchParams]);

  useEffect(() => {
    if (!currentUser) return;
    const myRoutines = routines.filter((r) => r.userId === currentUser.uid);
    const syncKey = `${currentUser.uid}:${myRoutines.length}:${myRoutines.reduce(
      (sum, r) => sum + (r.likesCount ?? 0),
      0
    )}`;
    if (lastStatsSyncRef.current === syncKey) return;
    lastStatsSyncRef.current = syncKey;

    let cancelled = false;
    const syncStats = async () => {
      let weeklySessions = 0;
      try {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const cutoffIso = sevenDaysAgo.toISOString().slice(0, 10);
        const logsQ = query(
          collection(db, `users/${currentUser.uid}/workoutLogs`),
          where('userId', '==', currentUser.uid),
          limit(50)
        );
        const snap = await getDocs(logsQ);
        snap.forEach((d) => {
          const performedDate = String(d.data().performedDate || '');
          if (performedDate >= cutoffIso) {
            weeklySessions += 1;
          }
        });
      } catch {
        weeklySessions = 0;
      }
      if (cancelled || (myRoutines.length === 0 && weeklySessions === 0)) return;
      await syncCurrentUserCommunityStats({
        userId: currentUser.uid,
        displayName:
          currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye',
        weeklySessions,
        publishedRoutines: routines,
      });
    };

    void syncStats();
    return () => {
      cancelled = true;
    };
  }, [currentUser, routines]);

  useEffect(() => {
    if (initialRoutineId) {
      const fromList = routines.find((r) => r.id === initialRoutineId);
      if (fromList) {
        setSelectedRoutine(fromList);
        return;
      }
      if (deepLinkedRoutine) {
        setSelectedRoutine(deepLinkedRoutine);
        return;
      }
    }
    setSelectedRoutine((prev) => {
      if (!prev) return null;
      const updated = routines.find((r) => r.id === prev.id);
      return updated ?? prev;
    });
  }, [routines, initialRoutineId, deepLinkedRoutine]);

  const likeMutation = useMutation({
    mutationFn: async (vars: {
      uid: string;
      routineId: string;
      isAlreadyLiked: boolean;
      nextLikes: number;
    }) => {
      await toggleRoutineLikeBatch(
        vars.uid,
        vars.routineId,
        vars.isAlreadyLiked,
        vars.nextLikes
      );
    },
  });

  const leaderboardEntries = useMemo(
    () =>
      buildWeeklyCommunityLeaderboard({
        statsDocs: communityStats,
        publishedRoutines: routines,
        maxItems: 8,
      }),
    [communityStats, routines]
  );

  const availableEquipments = useMemo(() => {
    const map = new Map<string, string>();
    for (const eq of EQUIPMENT_LIST) {
      map.set(eq.name.toLocaleLowerCase('tr-TR'), eq.name);
    }
    for (const item of routines) {
      for (const eq of item.equipments || []) {
        const trimmed = eq.trim();
        if (trimmed) {
          const key = trimmed.toLocaleLowerCase('tr-TR');
          if (!map.has(key)) map.set(key, trimmed);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'tr-TR'));
  }, [routines]);

  const filteredAndSortedRoutines = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const normalizedEquipment = selectedEquipment
      .trim()
      .toLocaleLowerCase('tr-TR');

    const filtered = routines.filter((item) => {
      if (onlyFollowing && currentUser && !followingIds.includes(item.userId)) {
        return false;
      }

      if (selectedCategory !== 'Tümü' && item.category !== selectedCategory) {
        return false;
      }

      if (selectedGoal !== 'Tümü' && inferRoutineGoal(item) !== selectedGoal) {
        return false;
      }

      if (!matchesRoutineMuscleFilter(item, selectedMuscle)) {
        return false;
      }

      if (!matchesDurationFilter(item.durationMin, selectedDuration)) {
        return false;
      }

      if (selectedEquipment !== 'Tümü') {
        const hasEquipment = item.equipments?.some((eq) => {
          const lower = eq.toLocaleLowerCase('tr-TR');
          return (
            lower === normalizedEquipment ||
            lower.includes(normalizedEquipment) ||
            normalizedEquipment.includes(lower)
          );
        });
        if (!hasEquipment) return false;
      }

      if (normalizedQuery) {
        const titleMatch = item.title
          .toLocaleLowerCase('tr-TR')
          .includes(normalizedQuery);
        const categoryMatch = item.category
          .toLocaleLowerCase('tr-TR')
          .includes(normalizedQuery);
        const equipmentMatch = item.equipments?.some((eq) =>
          eq.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
        );
        const stepMatch = item.steps?.some((st) =>
          st.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
        );
        return (
          titleMatch ||
          categoryMatch ||
          Boolean(equipmentMatch) ||
          Boolean(stepMatch)
        );
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'most-liked') {
        const aLikes = a.likesCount ?? 0;
        const bLikes = b.likesCount ?? 0;
        if (bLikes !== aLikes) return bLikes - aLikes;
      } else if (sortBy === 'top-rated') {
        const aRating = computeAverageRating(a.ratingSum, a.ratingCount);
        const bRating = computeAverageRating(b.ratingSum, b.ratingCount);
        if (bRating.average !== aRating.average) {
          return bRating.average - aRating.average;
        }
        if (bRating.count !== aRating.count) {
          return bRating.count - aRating.count;
        }
      } else if (sortBy === 'shortest-duration') {
        if (a.durationMin !== b.durationMin) {
          return a.durationMin - b.durationMin;
        }
      }

      const aSec = a.createdAt?.seconds ?? 0;
      const bSec = b.createdAt?.seconds ?? 0;
      return bSec - aSec;
    });
  }, [
    routines,
    onlyFollowing,
    currentUser,
    followingIds,
    searchQuery,
    selectedCategory,
    selectedGoal,
    selectedMuscle,
    selectedDuration,
    selectedEquipment,
    sortBy,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'Tümü' ||
    selectedGoal !== 'Tümü' ||
    selectedMuscle !== 'Tümü' ||
    selectedDuration !== 'Tümü' ||
    selectedEquipment !== 'Tümü' ||
    onlyFollowing;

  const resetFilters = useCallback(() => {
    setSearchQueryState('');
    const nextParams = buildExploreSearchParams({
      ...DEFAULT_EXPLORE_QUERY_STATE,
      sort: sortBy,
    });
    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: false });
    }
  }, [searchParams, setSearchParams, sortBy]);

  const handleToggleLike = async (
    e: React.MouseEvent,
    routine: ExploreRoutineDoc
  ) => {
    e.stopPropagation();

    if (!currentUser) {
      setLoginPromptRoutineId(routine.id);
      setGlobalLoginWarning('Beğenmek için giriş yapın.');
      return;
    }

    if (likingId === routine.id) return;

    const isAlreadyLiked = likedRoutineIds.includes(routine.id);
    const currentLikes = routine.likesCount ?? 0;
    const nextLikes = isAlreadyLiked
      ? Math.max(0, currentLikes - 1)
      : currentLikes + 1;

    qc.setQueryData<string[]>(['likedRoutines', currentUser.uid], (prev = []) =>
      isAlreadyLiked
        ? prev.filter((id) => id !== routine.id)
        : [...prev, routine.id]
    );
    qc.setQueryData<ExploreRoutineDoc[]>(routinesQueryKey, (prev = []) =>
      prev.map((item) =>
        item.id === routine.id ? { ...item, likesCount: nextLikes } : item
      )
    );

    setLikingId(routine.id);
    try {
      await likeMutation.mutateAsync({
        uid: currentUser.uid,
        routineId: routine.id,
        isAlreadyLiked,
        nextLikes,
      });
    } catch (error) {
      qc.setQueryData<string[]>(['likedRoutines', currentUser.uid], (prev = []) =>
        isAlreadyLiked
          ? [...prev, routine.id]
          : prev.filter((id) => id !== routine.id)
      );
      qc.setQueryData<ExploreRoutineDoc[]>(routinesQueryKey, (prev = []) =>
        prev.map((item) =>
          item.id === routine.id ? { ...item, likesCount: currentLikes } : item
        )
      );
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `sharedRoutines/${routine.id}`
      );
    } finally {
      setLikingId(null);
    }
  };

  const handleToggleFollow = async (
    targetUserId: string,
    targetAuthorName: string
  ) => {
    if (!currentUser) {
      setGlobalLoginWarning('Üye takip etmek için giriş yapın.');
      notifyToast.info('Takip etmek için giriş yapmalısınız.');
      return;
    }
    if (targetUserId === currentUser.uid || busyFollowId === targetUserId) {
      return;
    }

    setBusyFollowId(targetUserId);
    try {
      const nowFollowing = await toggleFollowAuthorBatch({
        currentUserId: currentUser.uid,
        targetUserId,
        targetAuthorName,
      });
      notifyToast.success(
        nowFollowing
          ? 'Üye takip listenize eklendi.'
          : 'Üye takipten çıkarıldı.'
      );
    } catch {
      notifyToast.error('Takip işlemi şu anda tamamlanamadı.');
    } finally {
      setBusyFollowId(null);
    }
  };

  const handleSubmitReview = async (
    routineId: string,
    rating: number,
    comment: string
  ) => {
    if (!currentUser) {
      setGlobalLoginWarning('Yorum ve puan bırakmak için giriş yapın.');
      return false;
    }
    setSubmittingReview(true);
    try {
      await submitRoutineReviewBatch({
        userId: currentUser.uid,
        routineId,
        authorDisplayName:
          currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye',
        rating,
        comment,
      });
      notifyToast.success('Değerlendirmeniz kaydedildi.');
      return true;
    } catch {
      notifyToast.error('Değerlendirme kaydedilemedi.');
      return false;
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (routineId: string, reviewUserId: string) => {
    if (!currentUser) return;
    setDeletingReviewId(reviewUserId);
    try {
      await deleteRoutineReviewBatch({ routineId, reviewUserId });
      notifyToast.success('Yorum kaldırıldı.');
    } catch {
      notifyToast.error('Yorum silinemedi.');
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleSubmitReport = async (
    routine: ExploreRoutineDoc,
    reason: RoutineReportReason,
    details: string
  ) => {
    if (!currentUser) {
      setGlobalLoginWarning('Rapor göndermek için giriş yapın.');
      return false;
    }
    setSubmittingReport(true);
    try {
      await submitRoutineReport({
        routine,
        reporterId: currentUser.uid,
        reporterName:
          currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye',
        reason,
        details,
      });
      notifyToast.success('Raporunuz moderasyon ekibine iletildi.');
      return true;
    } catch {
      notifyToast.error('Rapor gönderilemedi.');
      return false;
    } finally {
      setSubmittingReport(false);
    }
  };

  return {
    routines,
    loading,
    likedRoutineIds,
    followingIds,
    leaderboardEntries,
    reviews,
    reviewsLoading,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedGoal,
    setSelectedGoal,
    selectedMuscle,
    setSelectedMuscle,
    selectedDuration,
    setSelectedDuration,
    selectedEquipment,
    setSelectedEquipment,
    onlyFollowing,
    setOnlyFollowing,
    availableEquipments,
    hasActiveFilters,
    resetFilters,
    sortBy,
    setSortBy,
    selectedRoutine,
    setSelectedRoutine,
    likingId,
    busyFollowId,
    submittingReview,
    deletingReviewId,
    submittingReport,
    loginPromptRoutineId,
    setLoginPromptRoutineId,
    globalLoginWarning,
    setGlobalLoginWarning,
    pageLimit,
    setPageLimit,
    filteredAndSortedRoutines,
    handleToggleLike,
    handleToggleFollow,
    handleSubmitReview,
    handleDeleteReview,
    handleSubmitReport,
  };
}
