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
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { createNotification } from '../../services/notificationService';
import type {
  TrainerAssignmentDoc,
  TrainerProgramDoc,
  TrainerProgressNoteDoc,
} from '../../types/fitness';
import { getTodayDateString } from '../useWorkoutLogs';
import { useFirestoreCollectionQuery } from '../useFirestoreSubscriptionQuery';
import type {
  SaveTrainerProgramInput,
  SaveTrainerProgressNoteInput,
} from './types';

interface UseTrainerProgramsAndNotesOptions {
  user: User;
  isAdmin: boolean;
  resolvedTrainerName: string;
  assignments: TrainerAssignmentDoc[];
  setBusyKey: (key: string | null) => void;
  setActionError: (err: string) => void;
}

export function useTrainerProgramsAndNotes({
  user,
  isAdmin,
  resolvedTrainerName,
  assignments,
  setBusyKey,
  setActionError,
}: UseTrainerProgramsAndNotesOptions) {
  const { data: programs, isLoading: programsLoading } =
    useFirestoreCollectionQuery<TrainerProgramDoc>({
      queryKey: ['trainerPrograms', user.uid, isAdmin],
      firestorePath: 'trainerPrograms',
      buildQuery: () =>
        isAdmin
          ? query(collection(db, 'trainerPrograms'), limit(150))
          : query(
              collection(db, 'trainerPrograms'),
              where('trainerId', '==', user.uid)
            ),
      mapSnapshot: (snapshot) => {
        const list: TrainerProgramDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainerProgramDoc, 'id'>),
          });
        });
        list.sort(
          (a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0)
        );
        return list;
      },
    });

  const { data: progressNotes, isLoading: progressNotesLoading } =
    useFirestoreCollectionQuery<TrainerProgressNoteDoc>({
      queryKey: ['trainerProgressNotes', user.uid, isAdmin],
      firestorePath: 'trainerProgressNotes',
      buildQuery: () =>
        isAdmin
          ? query(collection(db, 'trainerProgressNotes'), limit(150))
          : query(
              collection(db, 'trainerProgressNotes'),
              where('trainerId', '==', user.uid)
            ),
      mapSnapshot: (snapshot) => {
        const list: TrainerProgressNoteDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainerProgressNoteDoc, 'id'>),
          });
        });
        list.sort((a, b) => {
          if (a.noteDate !== b.noteDate) {
            return b.noteDate.localeCompare(a.noteDate);
          }
          return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
        });
        return list;
      },
    });

  const saveProgram = async (
    input: SaveTrainerProgramInput
  ): Promise<boolean> => {
    setActionError('');
    const title = input.title.trim().slice(0, 120);
    if (title.length < 2) {
      setActionError('Program başlığı en az 2 karakter olmalıdır.');
      return false;
    }

    const equipments = input.equipments
      .map((item) => item.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20);
    const exercises = input.exercises
      .map((item) => item.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 25);

    if (equipments.length === 0 || exercises.length === 0) {
      setActionError('En az 1 ekipman ve 1 hareket adımı girmelisiniz.');
      return false;
    }

    const durationMin = Math.min(
      300,
      Math.max(5, Math.round(Number(input.durationMin) || 45))
    );
    const weeklyDays = Math.min(
      7,
      Math.max(1, Math.round(Number(input.weeklyDays) || 3))
    );
    const trainerNotes = (input.trainerNotes || '').trim().slice(0, 500);

    const isUpdate = Boolean(input.programId);
    const targetId =
      input.programId ||
      `tprog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const docPath = `trainerPrograms/${targetId}`;
    setBusyKey(targetId);

    try {
      if (isUpdate) {
        const existingProgram = programs.find((p) => p.id === targetId);
        const updatePayload: Record<string, unknown> = {
          title,
          goal: input.goal,
          level: input.level,
          category: input.category,
          durationMin,
          weeklyDays,
          equipments,
          exercises,
          status: input.status,
          trainerNotes,
          updatedAt: serverTimestamp(),
        };
        await updateDoc(doc(db, 'trainerPrograms', targetId), updatePayload);

        if (
          existingProgram?.status === 'taslak' &&
          input.status === 'aktif'
        ) {
          void createNotification({
            recipientUserId: input.memberId,
            senderId: user.uid,
            senderName: existingProgram.trainerName || resolvedTrainerName,
            type: 'new_program',
            title: 'Yeni Antrenman Programın Yayında',
            message: `${existingProgram.trainerName || resolvedTrainerName} "${title}" (${input.category}, ${durationMin} dk) programını senin için aktifleştirdi.`,
            actionView: 'my-workouts',
            relatedId: targetId,
          });
        } else if (input.status === 'aktif' || input.status === 'tamamlandı') {
          void createNotification({
            recipientUserId: input.memberId,
            senderId: user.uid,
            senderName: existingProgram?.trainerName || resolvedTrainerName,
            type: 'program_approved',
            title:
              input.status === 'tamamlandı'
                ? 'Antrenör Programını Onayladı'
                : 'Özel Antrenman Programın Güncellendi',
            message:
              input.status === 'tamamlandı'
                ? `${existingProgram?.trainerName || resolvedTrainerName} "${title}" programını başarıyla tamamlandı olarak onayladı.`
                : `${existingProgram?.trainerName || resolvedTrainerName} "${title}" programında güncellemeler yaptı ve onayladı.`,
            actionView: 'my-workouts',
            relatedId: targetId,
          });
        }
      } else {
        const assignment = assignments.find((a) => a.memberId === input.memberId);
        const ownerTrainerId = isAdmin
          ? assignment?.trainerId || user.uid
          : user.uid;
        const ownerTrainerName = isAdmin
          ? assignment?.trainerName || resolvedTrainerName
          : resolvedTrainerName;

        const createPayload: Record<string, unknown> = {
          memberId: input.memberId,
          memberName: input.memberName.trim().slice(0, 100),
          trainerId: ownerTrainerId,
          trainerName: ownerTrainerName,
          title,
          goal: input.goal,
          level: input.level,
          category: input.category,
          durationMin,
          weeklyDays,
          equipments,
          exercises,
          status: input.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (trainerNotes) {
          createPayload.trainerNotes = trainerNotes;
        }
        await setDoc(doc(db, 'trainerPrograms', targetId), createPayload);

        if (input.status === 'aktif') {
          void createNotification({
            recipientUserId: input.memberId,
            senderId: user.uid,
            senderName: ownerTrainerName,
            type: 'new_program',
            title: 'Yeni Antrenman Programı Hazırlandı',
            message: `${ownerTrainerName} senin için "${title}" (${input.category}, ${durationMin} dk) programını oluşturdu.`,
            actionView: 'my-workouts',
            relatedId: targetId,
          });
        }
      }
      return true;
    } catch (err) {
      console.error('Save trainer program error:', err);
      setActionError('Antrenman programı kaydedilirken bir hata oluştu.');
      handleFirestoreError(
        err,
        isUpdate ? OperationType.UPDATE : OperationType.CREATE,
        docPath
      );
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const assignProgramToMembers = async (
    memberIds: string[],
    templateInput: Omit<
      SaveTrainerProgramInput,
      'programId' | 'memberId' | 'memberName'
    >
  ): Promise<number> => {
    setActionError('');
    const uniqueIds = Array.from(new Set(memberIds)).filter(Boolean).slice(0, 20);
    if (uniqueIds.length === 0) {
      setActionError('Toplu atama için en az bir üye seçmelisiniz.');
      return 0;
    }
    const title = templateInput.title.trim().slice(0, 120);
    const equipments = templateInput.equipments
      .map((item) => item.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20);
    const exercises = templateInput.exercises
      .map((item) => item.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 25);

    if (title.length < 2 || equipments.length === 0 || exercises.length === 0) {
      setActionError(
        'Geçerli bir başlık, ekipman ve hareket listesi gereklidir.'
      );
      return 0;
    }

    setBusyKey('batch_assign_program');
    try {
      const batch = writeBatch(db);
      const durationMin = Math.min(
        300,
        Math.max(5, Math.round(Number(templateInput.durationMin) || 45))
      );
      const weeklyDays = Math.min(
        7,
        Math.max(1, Math.round(Number(templateInput.weeklyDays) || 3))
      );
      const trainerNotes = (templateInput.trainerNotes || '').trim().slice(0, 500);
      const createdTargets: {
        memberId: string;
        targetId: string;
        ownerTrainerName: string;
      }[] = [];

      for (const mId of uniqueIds) {
        const assignment = assignments.find((a) => a.memberId === mId);
        if (!assignment) continue;
        const ownerTrainerId = isAdmin
          ? assignment.trainerId || user.uid
          : user.uid;
        const ownerTrainerName = isAdmin
          ? assignment.trainerName || resolvedTrainerName
          : resolvedTrainerName;
        const targetId = `tprog_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        const payload: Record<string, unknown> = {
          memberId: mId,
          memberName: (assignment.memberName || 'Üye').slice(0, 100),
          trainerId: ownerTrainerId,
          trainerName: ownerTrainerName,
          title,
          goal: templateInput.goal,
          level: templateInput.level,
          category: templateInput.category,
          durationMin,
          weeklyDays,
          equipments,
          exercises,
          status: templateInput.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (trainerNotes) payload.trainerNotes = trainerNotes;
        batch.set(doc(db, 'trainerPrograms', targetId), payload);
        createdTargets.push({ memberId: mId, targetId, ownerTrainerName });
      }

      await batch.commit();

      if (templateInput.status === 'aktif') {
        for (const item of createdTargets) {
          void createNotification({
            recipientUserId: item.memberId,
            senderId: user.uid,
            senderName: item.ownerTrainerName,
            type: 'new_program',
            title: 'Yeni Antrenman Programı Atandı',
            message: `${item.ownerTrainerName} "${title}" (${templateInput.category}, ${durationMin} dk) programını hesabına atadı.`,
            actionView: 'my-workouts',
            relatedId: item.targetId,
          });
        }
      }

      return createdTargets.length;
    } catch (err) {
      setActionError('Toplu program ataması sırasında hata oluştu.');
      handleFirestoreError(err, OperationType.WRITE, 'trainerPrograms');
      return 0;
    } finally {
      setBusyKey(null);
    }
  };

  const deleteProgram = async (programId: string): Promise<void> => {
    setActionError('');
    setBusyKey(programId);
    try {
      await deleteDoc(doc(db, 'trainerPrograms', programId));
    } catch (err) {
      setActionError('Program silinirken bir hata oluştu.');
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `trainerPrograms/${programId}`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const saveProgressNote = async (
    input: SaveTrainerProgressNoteInput
  ): Promise<boolean> => {
    setActionError('');
    const milestoneTitle = input.milestoneTitle.trim().slice(0, 120);
    const observation = input.observation.trim().slice(0, 1000);
    if (milestoneTitle.length < 2 || observation.length < 5) {
      setActionError(
        'Başlık en az 2, gözlem notu en az 5 karakter olmalıdır.'
      );
      return false;
    }

    const noteDate = /^\d{4}-\d{2}-\d{2}$/.test(input.noteDate)
      ? input.noteDate
      : getTodayDateString();
    const isUpdate = Boolean(input.noteId);
    const noteId =
      input.noteId ||
      `tpnote_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const docPath = `trainerProgressNotes/${noteId}`;
    setBusyKey(noteId);

    try {
      const assignment = assignments.find((a) => a.memberId === input.memberId);
      const ownerTrainerId = isAdmin
        ? assignment?.trainerId || user.uid
        : user.uid;
      const ownerTrainerName = isAdmin
        ? assignment?.trainerName || resolvedTrainerName
        : resolvedTrainerName;

      const payload: Record<string, unknown> = {
        memberId: input.memberId,
        memberName: input.memberName.trim().slice(0, 100),
        trainerId: ownerTrainerId,
        trainerName: ownerTrainerName,
        noteDate,
        milestoneTitle,
        observation,
        visibility: input.visibility,
        updatedAt: serverTimestamp(),
      };
      const nextTarget = (input.nextTarget || '').trim().slice(0, 300);
      if (nextTarget) payload.nextTarget = nextTarget;
      if (
        typeof input.weightKgSnapshot === 'number' &&
        Number.isFinite(input.weightKgSnapshot) &&
        input.weightKgSnapshot >= 20 &&
        input.weightKgSnapshot <= 400
      ) {
        payload.weightKgSnapshot = Math.round(input.weightKgSnapshot * 10) / 10;
      }

      if (isUpdate) {
        await updateDoc(doc(db, 'trainerProgressNotes', noteId), payload);
      } else {
        payload.createdAt = serverTimestamp();
        await setDoc(doc(db, 'trainerProgressNotes', noteId), payload);
        if (input.visibility === 'shared') {
          void createNotification({
            recipientUserId: input.memberId,
            senderId: user.uid,
            senderName: ownerTrainerName,
            type: 'program_approved',
            title: `Yeni Antrenör İlerleme Notu: ${milestoneTitle}`,
            message: `${ownerTrainerName}: ${observation.slice(0, 150)}`,
            actionView: 'my-workouts',
            relatedId: noteId,
          });
        }
      }
      return true;
    } catch (err) {
      setActionError('İlerleme notu kaydedilirken bir hata oluştu.');
      handleFirestoreError(
        err,
        isUpdate ? OperationType.UPDATE : OperationType.CREATE,
        docPath
      );
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const deleteProgressNote = async (noteId: string): Promise<void> => {
    setActionError('');
    setBusyKey(noteId);
    try {
      await deleteDoc(doc(db, 'trainerProgressNotes', noteId));
    } catch (err) {
      setActionError('İlerleme notu silinirken bir hata oluştu.');
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `trainerProgressNotes/${noteId}`
      );
    } finally {
      setBusyKey(null);
    }
  };

  return {
    programs,
    programsLoading,
    progressNotes,
    progressNotesLoading,
    saveProgram,
    assignProgramToMembers,
    deleteProgram,
    saveProgressNote,
    deleteProgressNote,
  };
}
