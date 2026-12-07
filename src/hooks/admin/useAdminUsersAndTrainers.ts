import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { recordAdminAuditLog } from '../../services/adminAuditService';
import type { TrainerAssignmentDoc, UserRole } from '../../types/fitness';
import type { AdminUserOption } from '../useAdminPanelData';
import { useFirestoreCollectionQuery } from '../useFirestoreSubscriptionQuery';
import { isVerifiedBootstrapAdminEmail } from '../../../shared/auth/bootstrapAdmin';

interface RawUserRecord {
  userId: string;
  displayName: string;
  fallbackRole: UserRole;
  goal?: string;
  level?: string;
  createdAtSeconds?: number;
  updatedAtSeconds?: number;
}

export function useAdminUsersAndTrainers(
  user: User,
  resolvedAdminName: string
) {
  const [busyTrainerKey, setBusyTrainerKey] = useState<string | null>(null);

  const { data: rolesByUid } = useFirestoreCollectionQuery<{
    uid: string;
    rol: UserRole;
  }>({
    queryKey: ['adminUserRoles', user.uid],
    firestorePath: 'userRoles',
    silentError: true,
    buildQuery: () => query(collection(db, 'userRoles'), limit(300)),
    mapSnapshot: (snapshot) => {
      const list: Array<{ uid: string; rol: UserRole }> = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as { userId?: string; rol?: UserRole };
        const uid = data.userId || docSnap.id;
        if (
          data.rol === 'yonetici' ||
          data.rol === 'antrenor' ||
          data.rol === 'kullanici'
        ) {
          list.push({ uid, rol: data.rol });
        }
      });
      return list;
    },
  });

  const { data: rawUsers } = useFirestoreCollectionQuery<RawUserRecord>({
    queryKey: ['adminUsersDirectory', user.uid],
    firestorePath: 'users',
    silentError: true,
    buildQuery: () => query(collection(db, 'users'), limit(300)),
    mapSnapshot: (snapshot) => {
      const list: RawUserRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as {
          userId?: string;
          displayName?: string;
          rol?: UserRole;
          goal?: string;
          level?: string;
          createdAt?: { seconds?: number };
          updatedAt?: { seconds?: number };
        };
        const uid = data.userId || docSnap.id;
        const displayName = data.displayName || `Üye (${uid.slice(0, 6)})`;
        const fallbackRole: UserRole =
          data.rol === 'yonetici' || data.rol === 'antrenor'
            ? data.rol
            : 'kullanici';
        list.push({
          userId: uid,
          displayName,
          fallbackRole,
          goal: data.goal,
          level: data.level,
          createdAtSeconds: data.createdAt?.seconds,
          updatedAtSeconds: data.updatedAt?.seconds,
        });
      });
      return list;
    },
  });

  const roleMap = useMemo(() => {
    const map: Record<string, UserRole> = {};
    for (const item of rolesByUid) {
      map[item.uid] = item.rol;
    }
    return map;
  }, [rolesByUid]);

  const userDisplayNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of rawUsers) {
      map[u.userId] = u.displayName;
    }
    return map;
  }, [rawUsers]);

  const registeredUsers = useMemo<AdminUserOption[]>(() => {
    const isCurrentVerifiedOwner = isVerifiedBootstrapAdminEmail(
      user.email,
      user.emailVerified
    );
    return rawUsers
      .map((u) => ({
        userId: u.userId,
        displayName: u.displayName,
        rol:
          isCurrentVerifiedOwner && u.userId === user.uid
            ? 'yonetici'
            : roleMap[u.userId] || u.fallbackRole,
        goal: u.goal,
        level: u.level,
        createdAtSeconds: u.createdAtSeconds,
        updatedAtSeconds: u.updatedAtSeconds,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'tr'));
  }, [rawUsers, roleMap, user.email, user.emailVerified, user.uid]);

  const { data: trainerAssignments, isLoading: assignmentsLoading } =
    useFirestoreCollectionQuery<TrainerAssignmentDoc>({
      queryKey: ['adminTrainerAssignments', user.uid],
      firestorePath: 'trainerAssignments',
      buildQuery: () => query(collection(db, 'trainerAssignments'), limit(200)),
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

  const handleUpdateUserRole = async (
    targetUserId: string,
    nextRole: 'kullanici' | 'antrenor'
  ) => {
    setBusyTrainerKey(`role_${targetUserId}`);
    const docPath = `userRoles/${targetUserId}`;
    try {
      await setDoc(
        doc(db, 'userRoles', targetUserId),
        {
          userId: targetUserId,
          rol: nextRole,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      const targetName = userDisplayNames[targetUserId] || targetUserId;
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'role_update',
        targetType: 'user',
        targetId: targetUserId,
        targetTitle: targetName,
        summary: `${targetName} rolü "${nextRole}" olarak güncellendi.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    } finally {
      setBusyTrainerKey(null);
    }
  };

  const handleAssignTrainer = async (params: {
    memberId: string;
    memberName: string;
    trainerId: string;
    trainerName: string;
    specialty?: string;
    status: 'aktif' | 'pasif';
    isExisting: boolean;
  }) => {
    setBusyTrainerKey(`assign_${params.memberId}`);
    const docPath = `trainerAssignments/${params.memberId}`;
    try {
      const specialty = (params.specialty || '').trim().slice(0, 100);
      if (params.isExisting) {
        const updatePayload: Record<string, unknown> = {
          memberName: params.memberName.trim().slice(0, 100),
          trainerId: params.trainerId,
          trainerName: params.trainerName.trim().slice(0, 100),
          status: params.status,
          assignedBy: resolvedAdminName,
          updatedAt: serverTimestamp(),
        };
        if (specialty) {
          updatePayload.specialty = specialty;
        }
        await updateDoc(
          doc(db, 'trainerAssignments', params.memberId),
          updatePayload
        );
      } else {
        const createPayload: Record<string, unknown> = {
          memberId: params.memberId,
          memberName: params.memberName.trim().slice(0, 100),
          trainerId: params.trainerId,
          trainerName: params.trainerName.trim().slice(0, 100),
          status: params.status,
          assignedBy: resolvedAdminName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (specialty) {
          createPayload.specialty = specialty;
        }
        await setDoc(
          doc(db, 'trainerAssignments', params.memberId),
          createPayload
        );
      }

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'trainer_assign',
        targetType: 'user',
        targetId: params.memberId,
        targetTitle: params.memberName,
        summary: `${params.memberName} üyesine ${params.trainerName} antrenörü (${params.status}) olarak atandı.`,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        params.isExisting ? OperationType.UPDATE : OperationType.CREATE,
        docPath
      );
    } finally {
      setBusyTrainerKey(null);
    }
  };

  const handleRemoveTrainerAssignment = async (memberId: string) => {
    setBusyTrainerKey(`assign_${memberId}`);
    const docPath = `trainerAssignments/${memberId}`;
    try {
      await deleteDoc(doc(db, 'trainerAssignments', memberId));
      const memberLabel = userDisplayNames[memberId] || memberId;
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'trainer_assign',
        targetType: 'user',
        targetId: memberId,
        targetTitle: memberLabel,
        summary: `${memberLabel} üyesinin antrenör ataması kaldırıldı.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    } finally {
      setBusyTrainerKey(null);
    }
  };

  return {
    userDisplayNames,
    registeredUsers,
    trainerAssignments,
    assignmentsLoading,
    busyTrainerKey,
    handleUpdateUserRole,
    handleAssignTrainer,
    handleRemoveTrainerAssignment,
  };
}
