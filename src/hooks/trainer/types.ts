import type {
  FeedbackRating,
  FeedbackTopic,
  GoalId,
  LevelType,
  RoutineCategory,
  SupportedTimezone,
  TrainerProgramStatus,
} from '../../types/fitness';

export interface SaveTrainerProgramInput {
  programId?: string;
  memberId: string;
  memberName: string;
  title: string;
  goal: GoalId;
  level: LevelType;
  category: RoutineCategory;
  durationMin: number;
  weeklyDays: number;
  equipments: string[];
  exercises: string[];
  trainerNotes?: string;
  status: TrainerProgramStatus;
}

export interface SaveTrainerFeedbackInput {
  feedbackId?: string;
  memberId: string;
  memberName: string;
  topic: FeedbackTopic;
  rating: FeedbackRating;
  message: string;
  relatedDate: string;
}

export interface SaveTrainingAppointmentInput {
  memberId: string;
  memberName: string;
  appointmentDate: string;
  appointmentTime: string;
  timezone?: SupportedTimezone;
  durationMin: number;
  focusArea: string;
  notes?: string;
  status: 'beklemede' | 'onaylandı';
}

export interface SaveTrainerProgressNoteInput {
  noteId?: string;
  memberId: string;
  memberName: string;
  noteDate: string;
  milestoneTitle: string;
  observation: string;
  nextTarget?: string;
  weightKgSnapshot?: number;
  visibility: 'shared' | 'trainer_only';
}
