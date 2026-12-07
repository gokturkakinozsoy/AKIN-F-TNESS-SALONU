import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { collection, doc, limit, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import type {
  TrainerAssignmentDoc,
  UserProfileData,
  WeightLogDoc,
  WorkoutLogDoc,
} from '../../types/fitness';
import {
  useFirestoreCollectionQuery,
  useFirestoreDocumentQuery,
} from '../useFirestoreSubscriptionQuery';

export function useTrainerMemberProgress(user: User, isAdmin: boolean) {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');

  const { data: assignments, isLoading: assignmentsLoading } =
    useFirestoreCollectionQuery<TrainerAssignmentDoc>({
      queryKey: ['trainerAssignments', user.uid, isAdmin],
      firestorePath: 'trainerAssignments',
      buildQuery: () =>
        isAdmin
          ? query(collection(db, 'trainerAssignments'), limit(100))
          : query(
              collection(db, 'trainerAssignments'),
              where('trainerId', '==', user.uid)
            ),
      mapSnapshot: (snapshot) => {
        const list: TrainerAssignmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainerAssignmentDoc, 'id'>),
          });
        });
        list.sort((a, b) =>
          (a.memberName || '').localeCompare(b.memberName || '', 'tr')
        );
        return list;
      },
    });

  const activeAssignments = useMemo(
    () => assignments.filter((a) => a.status === 'aktif'),
    [assignments]
  );

  useEffect(() => {
    setSelectedMemberId((prev) => {
      if (prev && activeAssignments.some((a) => a.memberId === prev)) {
        return prev;
      }
      return activeAssignments[0]?.memberId || assignments[0]?.memberId || '';
    });
  }, [assignments, activeAssignments]);

  const selectedAssignment = useMemo(
    () =>
      assignments.find((a) => a.memberId === selectedMemberId) ||
      activeAssignments[0] ||
      null,
    [assignments, activeAssignments, selectedMemberId]
  );

  const activeMemberId =
    selectedAssignment?.status === 'aktif' ? selectedAssignment.memberId : '';
  const hasActiveMember = Boolean(activeMemberId);

  const { data: memberProfile } =
    useFirestoreDocumentQuery<UserProfileData | null>({
      queryKey: ['trainerMemberProfile', activeMemberId],
      firestorePath: activeMemberId ? `users/${activeMemberId}` : 'users',
      enabled: hasActiveMember,
      initialData: null,
      buildRef: () => doc(db, 'users', activeMemberId),
      mapSnapshot: (snap) =>
        snap.exists() ? (snap.data() as UserProfileData) : null,
    });

  const logsPath = activeMemberId ? `users/${activeMemberId}/workoutLogs` : '';
  const { data: memberWorkoutLogs, isLoading: memberLogsLoading } =
    useFirestoreCollectionQuery<WorkoutLogDoc>({
      queryKey: ['trainerMemberWorkoutLogs', activeMemberId],
      firestorePath: logsPath || 'workoutLogs',
      enabled: hasActiveMember,
      buildQuery: () =>
        query(
          collection(db, logsPath),
          where('userId', '==', activeMemberId)
        ),
      mapSnapshot: (snapshot) => {
        const list: WorkoutLogDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<WorkoutLogDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          if (a.performedDate !== b.performedDate) {
            return b.performedDate.localeCompare(a.performedDate);
          }
          return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
        });
        return list;
      },
    });

  const weightPath = activeMemberId ? `users/${activeMemberId}/weightLogs` : '';
  const { data: memberWeightLogs } =
    useFirestoreCollectionQuery<WeightLogDoc>({
      queryKey: ['trainerMemberWeightLogs', activeMemberId],
      firestorePath: weightPath || 'weightLogs',
      enabled: hasActiveMember,
      buildQuery: () =>
        query(
          collection(db, weightPath),
          where('userId', '==', activeMemberId)
        ),
      mapSnapshot: (snapshot) => {
        const list: WeightLogDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<WeightLogDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          if (a.recordedDate !== b.recordedDate) {
            return b.recordedDate.localeCompare(a.recordedDate);
          }
          return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
        });
        return list;
      },
    });

  return {
    assignments,
    activeAssignments,
    assignmentsLoading,
    selectedMemberId,
    setSelectedMemberId,
    selectedAssignment,
    memberProfile,
    memberWorkoutLogs,
    memberWeightLogs,
    memberProgressLoading: hasActiveMember ? memberLogsLoading : false,
  };
}
