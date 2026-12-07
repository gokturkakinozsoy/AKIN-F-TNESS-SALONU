export type GoalId = 'baslangic' | 'kilo-verme' | 'kas-gelistirme' | 'form-koruma';
export type LevelType = 'Başlangıç' | 'Orta' | 'İleri';
export type ContentStatus = 'taslak' | 'onay bekliyor' | 'yayında' | 'reddedildi';
export type RoutineStatus = ContentStatus;
export type RoutineCategory = 'Isınma' | 'Kardiyo' | 'Kuvvet' | 'Esneklik';
export type UserRole = 'kullanici' | 'antrenor' | 'yonetici';

export interface UserRoleDoc {
  userId: string;
  rol: UserRole;
  updatedBy?: string;
  updatedAt?: { seconds?: number };
}

export interface SharedRoutineDoc {
  id: string;
  userId: string;
  authorName: string;
  title: string;
  durationMin: number;
  targetDays: number;
  category: RoutineCategory;
  goal?: GoalId;
  equipments: string[];
  steps: string[];
  status: RoutineStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: { seconds?: number };
  ratingSum?: number;
  ratingCount?: number;
  weekNumber?: number;
  createdAt?: { seconds?: number };
}

export type AppView =
  | 'main'
  | 'explore'
  | 'membership'
  | 'classes'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'favorites'
  | 'profile'
  | 'share-workout'
  | 'my-workouts'
  | 'nutrition'
  | 'trainer-panel'
  | 'admin-panel'
  | 'pre-register'
  | 'kvkk';

export type MuscleRegionId =
  | 'chest'
  | 'lats'
  | 'upper-back'
  | 'lower-back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'cardio';

export type EquipmentMotionType =
  | 'cable-fly'
  | 'curved-run'
  | 'chest-press'
  | 'water-rower'
  | 'lat-pulldown'
  | 'leg-press';

export interface EquipmentLevelGuide {
  setsReps: string;
  tempo: string;
  weightGuidance: string;
  rest: string;
  tip: string;
}

export interface EquipmentMistake {
  mistake: string;
  whyRisky: string;
  fix: string;
}

export interface EquipmentItem {
  id: string;
  name: string;
  zone: string;
  targetMuscle: string;
  level: LevelType;
  goal: GoalId[];
  duration: string;
  sets: string;
  howToUse: string;
  safetyTip: string;
  image: string;
  videoDurationLabel: string;
  videoMotionType: EquipmentMotionType;
  setupSteps: string[];
  muscleActivation: {
    primary: MuscleRegionId[];
    secondary: MuscleRegionId[];
    primaryLabels: string[];
    secondaryLabels: string[];
    summary: string;
  };
  techniqueComparison: {
    correctTitle: string;
    correctPoints: string[];
    incorrectTitle: string;
    incorrectPoints: string[];
  };
  commonMistakes: EquipmentMistake[];
  levelGuides: Record<LevelType, EquipmentLevelGuide>;
}

export interface ExploreRoutineDoc extends SharedRoutineDoc {
  likesCount?: number;
}

export interface UserProfileData {
  userId: string;
  displayName: string;
  rol?: UserRole;
  goal: GoalId;
  level: LevelType;
  heightCm: number;
  weightKg: number;
  weeklyDays: number;
  kvkkConsent?: boolean;
  kvkkConsentAt?: { seconds?: number };
}

export type SupportedTimezone =
  | 'Europe/Istanbul'
  | 'Europe/Berlin'
  | 'Europe/London'
  | 'UTC';

export interface AppointmentSlotDoc {
  id: string;
  slotId: string;
  slotType: 'tour' | 'pt';
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  trainerId?: string;
  capacity: number;
  bookedCount: number;
  isBlocked?: boolean;
  updatedAt?: { seconds?: number };
}

export interface AppointmentDoc {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  goal: GoalId;
  level: LevelType;
  preferredTime: string;
  appointmentDate?: string;
  appointmentSlot?: string;
  timezone?: string;
  slotId?: string;
  rescheduledFrom?: string;
  cancelReason?: string;
  status: ContentStatus | 'iptal edildi';
}

export interface AdminAppointmentDoc {
  id: string;
  docPath: string;
  sourceType: 'member' | 'guest';
  userId?: string;
  fullName: string;
  phone: string;
  email?: string;
  goal: string;
  level: string;
  preferredTime: string;
  appointmentDate?: string;
  appointmentSlot?: string;
  timezone?: string;
  slotId?: string;
  rescheduledFrom?: string;
  cancelReason?: string;
  status: string;
  reviewedBy?: string;
  reviewedAt?: { seconds?: number };
  createdAt?: { seconds?: number };
}

export interface WorkoutPlanDoc {
  id: string;
  userId: string;
  authorName: string;
  title: string;
  goal: GoalId;
  level: LevelType;
  equipmentSummary: string;
  notes: string;
  status: ContentStatus;
  createdAt?: unknown;
}

export interface GeneratedExercise {
  name: string;
  targetMuscle: string;
  sets: string;
  howTo: string;
  safetyTip: string;
}

export interface GeneratedWorkoutPlan {
  title: string;
  category: RoutineCategory;
  durationMin: number;
  targetDays: number;
  level: string;
  description: string;
  warmupTip: string;
  cooldownTip: string;
  equipments: string[];
  exercises: GeneratedExercise[];
  steps: string[];
  disclaimer?: string;
}

export interface DailyQuota {
  dailyLimit: number;
  usedToday: number;
  remaining: number;
  isLimitReached?: boolean;
  burstLimit?: number;
  burstUsed?: number;
  burstRemaining?: number;
  burstResetInSec?: number;
}

export type MuscleGroup =
  | 'Göğüs'
  | 'Sırt'
  | 'Bacak'
  | 'Omuz'
  | 'Kol'
  | 'Karın / Core'
  | 'Kardiyo / Tüm Vücut';

export interface WorkoutLogDoc {
  id: string;
  userId: string;
  routineId?: string;
  routineTitle: string;
  category: RoutineCategory;
  muscleGroup?: MuscleGroup;
  completedSets: number;
  weightKg: number;
  durationMin: number;
  performedDate: string;
  notes?: string;
  createdAt?: { seconds?: number };
}

export interface WeightLogDoc {
  id: string;
  userId: string;
  weightKg: number;
  bodyFatPct?: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  recordedDate: string;
  notes?: string;
  createdAt?: { seconds?: number };
}

export interface VolumeProgressionPoint {
  dateLabel: string;
  isoDate: string;
  sessionVolumeKg: number;
  cumulativeVolumeKg: number;
  completedSets: number;
  routineTitle: string;
}

export interface PersonalRecordItem {
  id: string;
  title: string;
  muscleGroup: string;
  maxWeightKg: number;
  maxVolumeKg: number;
  bestDate: string;
  sessionsCount: number;
}

export type BmiCategory = 'Zayıf' | 'Normal' | 'Fazla Kilolu' | 'Obez';

export interface BodyCompositionStats {
  bmi: number | null;
  bmiCategory: BmiCategory | null;
  healthyRangeLabel: string | null;
  latestWeightKg: number | null;
  latestBodyFatPct: number | null;
  bodyFatDeltaPct: number | null;
  latestWaistCm: number | null;
  waistDeltaCm: number | null;
  latestChestCm: number | null;
  latestArmCm: number | null;
}

export interface WorkoutBadge {
  id: string;
  title: string;
  description: string;
  tier: 'bronz' | 'gumus' | 'altin';
  earned: boolean;
  progressCurrent: number;
  progressTarget: number;
}

export interface AiHistoryContext {
  totalSessions: number;
  currentStreakDays: number;
  recentWorkouts: Array<{
    title: string;
    category: RoutineCategory;
    muscleGroup?: string;
    completedSets: number;
    weightKg: number;
    durationMin: number;
    performedDate: string;
  }>;
  topRecords: Array<{
    title: string;
    maxWeightKg: number;
    maxVolumeKg: number;
  }>;
  latestWeightKg?: number;
}

export interface AiFormCoachInput {
  equipmentOrExercise: string;
  question: string;
  level: LevelType;
  injuryNote?: string;
}

export interface AiFormCoachResponse {
  summary: string;
  stepByStepCues: string[];
  commonMistakesToAvoid: string[];
  breathingAndTempo: string;
  safetyWarning: string;
  disclaimer: string;
}

export interface AdminAiUsageDoc {
  id: string;
  docPath: string;
  userId: string;
  date: string;
  count: number;
  windowCount: number;
  updatedAt?: { seconds?: number };
}

export type MembershipPackageId = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
export type MembershipStatus = 'aktif' | 'dondurulmuş' | 'süresi dolmuş';
export type PaymentMethod = 'Kredi / Banka Kartı' | 'Havale / EFT' | 'Salon Veznesi';
export type OnlinePaymentProvider = 'stripe' | 'iyzico';
export type PaymentProviderMode = OnlinePaymentProvider | 'manual';
export type CheckInEntryMethod = 'QR Okuma' | 'Yönetici Girişi';
export type PaymentTransactionType = 'Yeni Üyelik' | 'Üyelik Yenileme' | 'Aidat Tahsilatı';
export type PaymentStatus = 'ödendi' | 'beklemede' | 'gecikmiş';

export interface MembershipPackageDoc {
  packageId: MembershipPackageId;
  name: string;
  durationMonths: 1 | 3 | 6 | 12;
  priceTry: number;
  description: string;
  features: string[];
  isActive: boolean;
  updatedBy?: string;
  updatedAt?: { seconds?: number };
}

export interface UserMembershipDoc {
  id: string;
  docPath?: string;
  userId: string;
  memberName: string;
  packageId: MembershipPackageId;
  packageName: string;
  durationMonths: 1 | 3 | 6 | 12;
  priceTry: number;
  startDate: string;
  endDate: string;
  status: MembershipStatus;
  frozenAt?: string;
  freezeReason?: string;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: { seconds?: number };
}

export interface MembershipPaymentDoc {
  id: string;
  docPath?: string;
  userId: string;
  memberName: string;
  packageId: MembershipPackageId;
  packageName: string;
  durationMonths: 1 | 3 | 6 | 12;
  amountTry: number;
  paymentMethod: PaymentMethod;
  transactionType: PaymentTransactionType;
  periodStart: string;
  periodEnd: string;
  status: PaymentStatus;
  dueDate?: string;
  paidDate?: string;
  notes?: string;
  paymentProvider?: PaymentProviderMode;
  providerTransactionId?: string;
  receiptNumber?: string;
  cardLast4?: string;
  cardBrand?: string;
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface GymCheckInDoc {
  id: string;
  docPath?: string;
  userId: string;
  memberName: string;
  qrCode: string;
  checkInDate: string;
  checkInTime: string;
  checkOutTime?: string;
  relatedClassTitle?: string;
  entryMethod: CheckInEntryMethod;
  membershipStatus: MembershipStatus | 'yok';
  createdAt?: { seconds?: number };
}

export interface GymOccupancyDoc {
  currentCount: number;
  maxCapacity: number;
  peakHoursNote?: string;
  updatedBy?: string;
  updatedAt?: { seconds?: number };
}

export type GroupClassCategory =
  | 'Pilates'
  | 'Spinning'
  | 'HIIT'
  | 'Yoga'
  | 'Kuvvet'
  | 'Fonksiyonel';

export type GymDayOfWeek =
  | 'Pazartesi'
  | 'Salı'
  | 'Çarşamba'
  | 'Perşembe'
  | 'Cuma'
  | 'Cumartesi'
  | 'Pazar';

export interface GroupClassDoc {
  id: string;
  classId: string;
  title: string;
  category: GroupClassCategory;
  instructorName: string;
  dayOfWeek: GymDayOfWeek;
  classDate: string;
  startTime: string;
  durationMin: number;
  studioRoom: string;
  level: LevelType;
  capacity: number;
  enrolledCount: number;
  isActive: boolean;
  description?: string;
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface ClassBookingDoc {
  id: string;
  classId: string;
  classTitle: string;
  userId: string;
  memberName: string;
  status: 'kayıtlı' | 'katıldı';
  bookedAt?: { seconds?: number };
  checkedInAt?: { seconds?: number };
}

export type TrainerProgramStatus = 'taslak' | 'aktif' | 'tamamlandı';
export type FeedbackTopic =
  | 'Performans Değerlendirmesi'
  | 'Form & Teknik'
  | 'Beslenme & Toparlanma'
  | 'Hedef Güncelleme';
export type FeedbackRating = 'Harika' | 'İyi' | 'Geliştirilmeli';
export type TrainingAppointmentStatus =
  | 'beklemede'
  | 'onaylandı'
  | 'tamamlandı'
  | 'iptal edildi';

export interface TrainerAssignmentDoc {
  id: string;
  memberId: string;
  memberName: string;
  trainerId: string;
  trainerName: string;
  specialty?: string;
  status: 'aktif' | 'pasif';
  assignedBy: string;
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface TrainerProgramDoc {
  id: string;
  memberId: string;
  memberName: string;
  trainerId: string;
  trainerName: string;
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
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface TrainerFeedbackDoc {
  id: string;
  memberId: string;
  memberName: string;
  trainerId: string;
  trainerName: string;
  topic: FeedbackTopic;
  rating: FeedbackRating;
  message: string;
  relatedDate: string;
  memberRead: boolean;
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface TrainerProgressNoteDoc {
  id: string;
  memberId: string;
  memberName: string;
  trainerId: string;
  trainerName: string;
  noteDate: string;
  milestoneTitle: string;
  observation: string;
  nextTarget?: string;
  weightKgSnapshot?: number;
  visibility: 'shared' | 'trainer_only';
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface TrainingAppointmentDoc {
  id: string;
  memberId: string;
  memberName: string;
  trainerId: string;
  trainerName: string;
  appointmentDate: string;
  appointmentTime: string;
  timezone?: string;
  durationMin: number;
  focusArea: string;
  notes?: string;
  rescheduledFrom?: string;
  cancelReason?: string;
  status: TrainingAppointmentStatus;
  requestedBy: 'antrenor' | 'uye';
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export type NotificationType =
  | 'workout_reminder'
  | 'membership_expiry'
  | 'new_program'
  | 'program_approved'
  | 'appointment_status'
  | 'inactivity_reminder'
  | 'dues_reminder'
  | 'class_booking';

export type NotificationActionView =
  | 'my-workouts'
  | 'membership'
  | 'classes'
  | 'trainer-panel'
  | 'explore'
  | 'profile';

export interface AppNotificationDoc {
  id: string;
  userId: string;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  message: string;
  actionView?: NotificationActionView;
  relatedId?: string;
  isRead: boolean;
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export type MealType = 'Kahvaltı' | 'Öğle' | 'Akşam' | 'Ara Öğün';
export type DietaryPreference =
  | 'Dengeli'
  | 'Yüksek Protein'
  | 'Vejetaryen'
  | 'Ekonomik & Pratik';

export interface NutritionTargetDoc {
  id: string;
  userId: string;
  goal: GoalId;
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  waterTargetMl: number;
  updatedAt?: { seconds?: number };
}

export interface MealLogDoc {
  id: string;
  userId: string;
  mealType: MealType;
  foodName: string;
  portionLabel?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  loggedDate: string;
  notes?: string;
  createdAt?: { seconds?: number };
}

export interface WaterLogDoc {
  id: string;
  userId: string;
  date: string;
  amountMl: number;
  updatedAt?: { seconds?: number };
}

export interface AiNutritionMealSuggestion {
  mealType: MealType;
  title: string;
  portionLabel: string;
  description: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface AiNutritionAdvice {
  strategySummary: string;
  hydrationTip: string;
  prePostWorkoutTip: string;
  sampleMeals: AiNutritionMealSuggestion[];
  disclaimer: string;
}

export type AdminBackupScope =
  | 'full-snapshot'
  | 'memberships-payments'
  | 'workouts-analytics';

export interface AdminBackupDoc {
  id: string;
  backupId: string;
  createdBy: string;
  createdByName: string;
  scope: AdminBackupScope;
  totalRecords: number;
  checksum: string;
  notes?: string;
  createdAt?: { seconds?: number };
}

export interface RoutineReviewDoc {
  id: string;
  routineId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface UserFollowDoc {
  id: string;
  userId: string;
  targetUserId: string;
  targetAuthorName: string;
  createdAt?: { seconds?: number };
}

export interface CommunityStatsDoc {
  id: string;
  userId: string;
  displayName: string;
  followersCount: number;
  weeklyScore: number;
  weeklySessions: number;
  publishedRoutinesCount: number;
  totalLikes: number;
  isPublic: boolean;
  updatedAt?: { seconds?: number };
}

export type RoutineReportReason =
  | 'Uygunsuz İçerik'
  | 'Hatalı / Güvensiz Teknik'
  | 'Spam / Reklam'
  | 'Diğer';

export type RoutineReportStatus = 'inceleniyor' | 'çözüldü' | 'reddedildi';

export type RoutineReportResolution =
  | 'yayında_kaldı'
  | 'yayından_kaldırıldı'
  | 'yoksayıldı';

export interface RoutineReportDoc {
  id: string;
  routineId: string;
  routineTitle: string;
  routineAuthorId: string;
  routineAuthorName: string;
  reporterId: string;
  reporterName: string;
  reason: RoutineReportReason;
  details?: string;
  status: RoutineReportStatus;
  resolution?: RoutineReportResolution;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt?: { seconds?: number };
  reviewedAt?: { seconds?: number };
}

export type AdminAuditActionType =
  | 'routine_approve'
  | 'routine_reject'
  | 'bulk_routine_approve'
  | 'bulk_routine_reject'
  | 'report_resolve'
  | 'report_unpublish'
  | 'bulk_report_resolve'
  | 'appointment_approve'
  | 'appointment_reject'
  | 'appointment_reschedule'
  | 'bulk_appointment_decision'
  | 'role_update'
  | 'trainer_assign'
  | 'membership_update'
  | 'package_update'
  | 'backup_create'
  | 'csv_import';

export type AdminAuditTargetType =
  | 'routine'
  | 'report'
  | 'appointment'
  | 'user'
  | 'membership'
  | 'package'
  | 'groupClass'
  | 'backup';

export interface AdminAuditLogDoc {
  id: string;
  actorId: string;
  actorName: string;
  actionType: AdminAuditActionType;
  targetType: AdminAuditTargetType;
  targetId: string;
  targetTitle: string;
  summary: string;
  itemCount?: number;
  createdAt?: { seconds?: number };
}

export type ChallengeMetricType =
  | 'gym_days'
  | 'volume_kg'
  | 'workout_sessions'
  | 'active_minutes';

export type ChallengeBadgeTier = 'bronz' | 'gumus' | 'altin';

export interface MonthlyChallengeDoc {
  id: string;
  challengeId: string;
  monthKey: string;
  title: string;
  description: string;
  metricType: ChallengeMetricType;
  targetValue: number;
  unitLabel: string;
  badgeId: string;
  badgeTitle: string;
  badgeTier: ChallengeBadgeTier;
  participantsCount: number;
  completedCount: number;
  isActive: boolean;
  createdBy: string;
  createdAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface ChallengeParticipantDoc {
  id: string;
  challengeId: string;
  userId: string;
  displayName: string;
  monthKey: string;
  currentValue: number;
  targetValue: number;
  progressPct: number;
  isCompleted: boolean;
  badgeTitle: string;
  badgeTier: ChallengeBadgeTier;
  cheersCount: number;
  joinedAt?: { seconds?: number };
  completedAt?: { seconds?: number };
  updatedAt?: { seconds?: number };
}

export interface ChallengeCheerDoc {
  id: string;
  challengeId: string;
  targetUserId: string;
  senderId: string;
  senderName: string;
  createdAt?: { seconds?: number };
}

export type PushSubscriptionChannelMode = 'fcm' | 'browser';

export interface PushNotificationPreferences {
  enabled: boolean;
  approvedAppointments: boolean;
  upcomingClasses: boolean;
  minutesBefore: number;
}

export interface PushSubscriptionDoc {
  id: string;
  userId: string;
  deviceId: string;
  channelMode: PushSubscriptionChannelMode;
  fcmToken?: string;
  enabled: boolean;
  approvedAppointments: boolean;
  upcomingClasses: boolean;
  minutesBefore: number;
  userAgent?: string;
  updatedAt?: { seconds?: number };
}

