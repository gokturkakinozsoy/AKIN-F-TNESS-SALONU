import { useState } from 'react';
import type { User } from 'firebase/auth';
import type { UserRole } from '../types/fitness';
import { useTrainerMemberProgress } from './trainer/useTrainerMemberProgress';
import { useTrainerProgramsAndNotes } from './trainer/useTrainerProgramsAndNotes';
import { useTrainerFeedbackAndAppointments } from './trainer/useTrainerFeedbackAndAppointments';

export type {
  SaveTrainerProgramInput,
  SaveTrainerFeedbackInput,
  SaveTrainingAppointmentInput,
  SaveTrainerProgressNoteInput,
} from './trainer/types';

export function useTrainerData(
  user: User,
  userRole: UserRole,
  trainerDisplayName?: string
) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const resolvedTrainerName = (
    trainerDisplayName ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'Antrenör'
  ).slice(0, 100);

  const isAdmin = userRole === 'yonetici';

  const memberProgress = useTrainerMemberProgress(user, isAdmin);
  const programsAndNotes = useTrainerProgramsAndNotes({
    user,
    isAdmin,
    resolvedTrainerName,
    assignments: memberProgress.assignments,
    setBusyKey,
    setActionError,
  });
  const feedbackAndAppointments = useTrainerFeedbackAndAppointments({
    user,
    isAdmin,
    resolvedTrainerName,
    assignments: memberProgress.assignments,
    setBusyKey,
    setActionError,
  });

  return {
    resolvedTrainerName,
    ...memberProgress,
    ...programsAndNotes,
    ...feedbackAndAppointments,
    busyKey,
    actionError,
  };
}
