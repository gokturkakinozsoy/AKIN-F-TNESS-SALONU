import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  Dumbbell,
  Eye,
  FileText,
  Lock,
  MessageSquare,
  Pencil,
  Scale,
  Target,
  Trash2,
  TrendingUp,
  User as UserIcon,
} from 'lucide-react';
import type {
  GoalId,
  MuscleGroup,
  TrainerAssignmentDoc,
  TrainerProgressNoteDoc,
  UserProfileData,
  WeightLogDoc,
  WorkoutLogDoc,
} from '../../types/fitness';
import type { SaveTrainerProgressNoteInput } from '../../hooks/useTrainerData';
import {
  daysBetweenDates,
  formatTurkishDate,
  getTurkeyDateStr,
} from '../../utils/membershipHelpers';
import {
  buildBodyWeightSeries,
  buildMuscleGroupDistribution,
  buildWeightProgressionSeries,
  inferMuscleGroup,
  MUSCLE_GROUPS,
} from '../../utils/progressAnalytics';
import {
  MuscleDistributionDonut,
  SvgTrendLineChart,
  type TrendPointItem,
} from '../workouts/ProgressCharts';

interface TrainerMembersTabProps {
  assignment: TrainerAssignmentDoc | null;
  memberProfile: UserProfileData | null;
  workoutLogs: WorkoutLogDoc[];
  weightLogs: WeightLogDoc[];
  progressNotes?: TrainerProgressNoteDoc[];
  loading: boolean;
  busyKey: string | null;
  onQuickAction: (tab: 'programs' | 'feedback' | 'appointments') => void;
  onSendReminder: (
    memberId: string,
    memberName: string,
    daysInactive: number | null
  ) => Promise<boolean>;
  onSaveProgressNote?: (input: SaveTrainerProgressNoteInput) => Promise<boolean>;
  onDeleteProgressNote?: (noteId: string) => Promise<void>;
}

const GOAL_LABELS: Record<GoalId, string> = {
  baslangic: 'Spora Yeni Başlıyor',
  'kilo-verme': 'Yağ Yakımı & Kondisyon',
  'kas-gelistirme': 'Kas Gelişimi & Kuvvet',
  'form-koruma': 'Form Koruma & Zindelik',
};

function getMondayStr(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  const wy = dt.getUTCFullYear();
  const wm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const wd = String(dt.getUTCDate()).padStart(2, '0');
  return `${wy}-${wm}-${wd}`;
}

export default function TrainerMembersTab({
  assignment,
  memberProfile,
  workoutLogs,
  weightLogs,
  progressNotes = [],
  loading,
  busyKey,
  onQuickAction,
  onSendReminder,
  onSaveProgressNote,
  onDeleteProgressNote,
}: TrainerMembersTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const todayStr = useMemo(() => getTurkeyDateStr(), []);
  const currentMonday = useMemo(() => getMondayStr(todayStr), [todayStr]);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'Tümü'>(
    'Tümü'
  );
  const [remindedMemberId, setRemindedMemberId] = useState<string | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<string | undefined>(undefined);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDate, setNoteDate] = useState(todayStr);
  const [noteWeightKg, setNoteWeightKg] = useState('');
  const [noteNextTarget, setNoteNextTarget] = useState('');
  const [noteObservation, setNoteObservation] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<'shared' | 'trainer_only'>(
    'shared'
  );
  const [noteStatusMsg, setNoteStatusMsg] = useState('');

  const memberNotes = useMemo(
    () =>
      assignment
        ? progressNotes.filter((n) => n.memberId === assignment.memberId)
        : [],
    [progressNotes, assignment]
  );

  const handleEditNote = (note: TrainerProgressNoteDoc) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.milestoneTitle);
    setNoteDate(note.noteDate);
    setNoteWeightKg(
      typeof note.weightKgSnapshot === 'number'
        ? String(note.weightKgSnapshot)
        : ''
    );
    setNoteNextTarget(note.nextTarget || '');
    setNoteObservation(note.observation);
    setNoteVisibility(note.visibility);
    setNoteStatusMsg('');
  };

  const resetNoteForm = () => {
    setEditingNoteId(undefined);
    setNoteTitle('');
    setNoteDate(todayStr);
    setNoteWeightKg('');
    setNoteNextTarget('');
    setNoteObservation('');
    setNoteVisibility('shared');
  };

  const handleSaveNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignment || !onSaveProgressNote) return;
    setNoteStatusMsg('');
    const parsedWeight = Number(noteWeightKg);
    const ok = await onSaveProgressNote({
      noteId: editingNoteId,
      memberId: assignment.memberId,
      memberName: memberProfile?.displayName || assignment.memberName,
      noteDate,
      milestoneTitle: noteTitle,
      observation: noteObservation,
      nextTarget: noteNextTarget || undefined,
      weightKgSnapshot:
        noteWeightKg.trim() && Number.isFinite(parsedWeight)
          ? parsedWeight
          : undefined,
      visibility: noteVisibility,
    });
    if (ok) {
      setNoteStatusMsg(
        editingNoteId
          ? t('trainer.members.noteUpdated')
          : t('trainer.members.noteSaved')
      );
      resetNoteForm();
      setTimeout(() => setNoteStatusMsg(''), 3000);
    }
  };

  const daysSinceLastWorkout = useMemo(() => {
    const latest = workoutLogs[0]?.performedDate;
    if (!latest) return null;
    return daysBetweenDates(latest, todayStr);
  }, [workoutLogs, todayStr]);

  const weekSessions = useMemo(
    () =>
      workoutLogs.filter((l) => l.performedDate >= currentMonday).length,
    [workoutLogs, currentMonday]
  );

  const totalSets = useMemo(
    () => workoutLogs.reduce((s, l) => s + (Number(l.completedSets) || 0), 0),
    [workoutLogs]
  );

  const weeklyTarget = memberProfile?.weeklyDays || 3;

  const muscleDistribution = useMemo(
    () => buildMuscleGroupDistribution(workoutLogs),
    [workoutLogs]
  );

  const strengthSeries = useMemo(
    () =>
      buildWeightProgressionSeries(workoutLogs, selectedMuscle, 3, todayStr),
    [workoutLogs, selectedMuscle, todayStr]
  );

  const strengthPoints: TrendPointItem[] = useMemo(
    () =>
      strengthSeries.points.map((p) => ({
        id: p.id,
        date: p.date,
        label: p.label,
        value: p.weightKg,
        subtitle: p.routineTitle,
        meta: `${t(`common.muscles.${p.muscleGroup}`, {
          defaultValue: p.muscleGroup,
        })} · ${t('workouts.analytics.setsCount', { sets: p.sets })}`,
      })),
    [strengthSeries.points, t]
  );

  const bodyWeightSeries = useMemo(
    () => buildBodyWeightSeries(weightLogs, 6, todayStr),
    [weightLogs, todayStr]
  );

  const weightPoints: TrendPointItem[] = useMemo(
    () =>
      bodyWeightSeries.points.map((p) => ({
        id: p.id,
        date: p.date,
        label: p.label,
        value: p.weightKg,
        subtitle: p.notes || t('workouts.analytics.weightLogSubtitle'),
      })),
    [bodyWeightSeries.points, t]
  );

  if (!assignment) {
    return (
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center space-y-2">
        <UserIcon className="w-8 h-8 text-[#00ff66] mx-auto" />
        <p className="text-sm font-semibold text-[#e2e8f0]">
          {t('trainer.members.emptyTitle')}
        </p>
        <p className="text-xs text-[#94a3b8] max-w-md mx-auto">
          {t('trainer.members.emptyDesc')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Seçili Üye Profil Kartı & Hızlı Aksiyonlar */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
            <span className="text-[#00ff66] font-semibold">
              {assignment.status === 'aktif'
                ? t('trainer.members.activeAssignment')
                : t('trainer.members.passiveAssignment')}
            </span>
            {assignment.specialty && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {t(`admin.trainers.specialties.${assignment.specialty}`, {
                    defaultValue: assignment.specialty,
                  })}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {memberProfile?.goal
                ? t(`common.goals.${memberProfile.goal}`, {
                    defaultValue: GOAL_LABELS[memberProfile.goal],
                  })
                : t('trainer.members.noGoalInfo')}
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#e2e8f0]">
            {memberProfile?.displayName || assignment.memberName}
          </h2>
          <p className="text-xs text-[#94a3b8] tabular-nums">
            {t('trainer.members.levelLabel')}{' '}
            <strong className="text-[#e2e8f0]">
              {memberProfile?.level
                ? t(`common.levels.${memberProfile.level}`, {
                    defaultValue: memberProfile.level,
                  })
                : '—'}
            </strong>{' '}
            · {t('trainer.members.heightLabel')}{' '}
            <strong className="text-[#e2e8f0]">
              {memberProfile?.heightCm ? `${memberProfile.heightCm} cm` : '—'}
            </strong>{' '}
            · {t('trainer.members.currentWeightLabel')}{' '}
            <strong className="text-[#e2e8f0]">
              {bodyWeightSeries.latestWeight ?? memberProfile?.weightKg ?? '—'} kg
            </strong>{' '}
            · {t('trainer.members.weeklyTargetLabel')}{' '}
            <strong className="text-[#e2e8f0]">
              {t('trainer.members.daysValue', { count: weeklyTarget })}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onQuickAction('programs')}
            className="px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Dumbbell className="w-3.5 h-3.5" />
            <span>{t('trainer.members.prepareProgramBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('feedback')}
            className="px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('trainer.members.writeFeedbackBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('appointments')}
            className="px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>{t('trainer.members.scheduleAptBtn')}</span>
          </button>
          <button
            type="button"
            disabled={busyKey === `remind_${assignment.memberId}`}
            onClick={async () => {
              const ok = await onSendReminder(
                assignment.memberId,
                memberProfile?.displayName || assignment.memberName,
                daysSinceLastWorkout
              );
              if (ok) {
                setRemindedMemberId(assignment.memberId);
              }
            }}
            className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              remindedMemberId === assignment.memberId
                ? 'bg-[#00ff66]/15 border-[#00ff66]/40 text-[#00ff66]'
                : 'bg-[#121416] border-amber-500/35 text-amber-300 hover:bg-amber-500/15'
            }`}
          >
            {remindedMemberId === assignment.memberId ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('trainer.members.reminderSent')}</span>
              </>
            ) : (
              <>
                <Bell className="w-3.5 h-3.5" />
                <span>
                  {daysSinceLastWorkout !== null && daysSinceLastWorkout >= 5
                    ? t('trainer.members.remindInactivity', {
                        days: daysSinceLastWorkout,
                      })
                    : t('trainer.members.sendReminder')}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Üye Gelişim KPI Şeridi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs text-[#94a3b8] block mb-1">
              {t('trainer.members.kpiThisWeekGoal')}
            </span>
            <p className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
              {weekSessions} / {weeklyTarget}
            </p>
            <span className="text-[11px] text-[#94a3b8]">
              {t('trainer.members.kpiWeeklyConsistency')}
            </span>
          </div>
          <Target className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs text-[#94a3b8] block mb-1">
              {t('trainer.members.kpiTotalWorkouts')}
            </span>
            <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
              {t('trainer.members.kpiSessionsValue', {
                count: workoutLogs.length,
              })}
            </p>
            <span className="text-[11px] text-[#94a3b8] tabular-nums">
              {t('trainer.members.kpiTotalSets', { count: totalSets })}
            </span>
          </div>
          <Activity className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs text-[#94a3b8] block mb-1">
              {t('trainer.members.kpiStrengthDelta')}
            </span>
            <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
              {strengthSeries.deltaKg !== null
                ? `${strengthSeries.deltaKg >= 0 ? '+' : ''}${strengthSeries.deltaKg} kg`
                : '—'}
            </p>
            <span className="text-[11px] text-[#94a3b8] tabular-nums">
              PR: {strengthSeries.maxWeight ? `${strengthSeries.maxWeight} kg` : '—'}
            </span>
          </div>
          <TrendingUp className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs text-[#94a3b8] block mb-1">
              {t('trainer.members.kpiWeightDelta')}
            </span>
            <p className="font-display text-2xl font-bold text-[#38bdf8] tabular-nums">
              {bodyWeightSeries.deltaKg !== null
                ? `${bodyWeightSeries.deltaKg > 0 ? '+' : ''}${bodyWeightSeries.deltaKg} kg`
                : bodyWeightSeries.latestWeight !== null
                ? `${bodyWeightSeries.latestWeight} kg`
                : '—'}
            </p>
            <span className="text-[11px] text-[#94a3b8] tabular-nums">
              {t('trainer.members.kpiMeasurementsCount', {
                count: weightLogs.length,
              })}
            </span>
          </div>
          <Scale className="w-5 h-5 text-[#38bdf8] shrink-0" />
        </div>
      </div>

      {loading ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-xs text-[#94a3b8]">
          {t('trainer.members.loadingLogs')}
        </div>
      ) : (
        <>
          {/* Güç & Kilo Grafikleri */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#e2e8f0]">
                    {t('trainer.members.strengthChartTitle')}
                  </h3>
                  <p className="text-xs text-[#94a3b8]">
                    {t('trainer.members.strengthChartDesc')}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMuscle('Tümü')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                    selectedMuscle === 'Tümü'
                      ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                      : 'bg-[#121416] border-white/[0.08] text-[#94a3b8]'
                  }`}
                >
                  {t('common.all')}
                </button>
                {MUSCLE_GROUPS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMuscle(m.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      selectedMuscle === m.id
                        ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                        : 'bg-[#121416] border-white/[0.08] text-[#94a3b8]'
                    }`}
                  >
                    {t(`common.muscles.${m.id}`, { defaultValue: m.label })}
                  </button>
                ))}
              </div>

              <SvgTrendLineChart
                points={strengthPoints}
                unit="kg"
                strokeColor="#00ff66"
                gradientId="trainer-member-strength"
                emptyTitle={t('trainer.members.emptyStrengthTitle')}
                emptyDescription={t('trainer.members.emptyStrengthDesc')}
              />
            </div>

            <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#e2e8f0]">
                  {t('trainer.members.weightChartTitle')}
                </h3>
                <p className="text-xs text-[#94a3b8]">
                  {t('trainer.members.weightChartDesc')}
                </p>
              </div>

              <SvgTrendLineChart
                points={weightPoints}
                unit="kg"
                strokeColor="#38bdf8"
                gradientId="trainer-member-weight"
                emptyTitle={t('trainer.members.emptyWeightTitle')}
                emptyDescription={t('trainer.members.emptyWeightDesc')}
              />
            </div>
          </div>

          {/* Kas Grubu Dağılımı ve Son Antrenman Kayıtları */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#e2e8f0]">
                  {t('trainer.members.muscleDistTitle')}
                </h3>
                <p className="text-xs text-[#94a3b8]">
                  {t('trainer.members.muscleDistDesc')}
                </p>
              </div>
              <MuscleDistributionDonut
                items={muscleDistribution.items}
                totalSessions={muscleDistribution.totalSessions}
                totalSets={muscleDistribution.totalSets}
              />
            </div>

            <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#e2e8f0]">
                  {t('trainer.members.recentLogsTitle')}
                </h3>
                <span className="text-xs text-[#94a3b8] tabular-nums">
                  {t('trainer.members.recordsCount', {
                    count: workoutLogs.length,
                  })}
                </span>
              </div>

              {workoutLogs.length === 0 ? (
                <p className="text-xs text-[#94a3b8] py-6 text-center">
                  {t('trainer.members.emptyLogs')}
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {workoutLogs.slice(0, 10).map((log) => {
                    const inferredMuscle = inferMuscleGroup(log);
                    return (
                      <div
                        key={log.id}
                        className="p-3 rounded-lg bg-[#121416] border border-white/[0.06] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-[#94a3b8] text-[11px]">
                            <span className="text-[#00ff66] font-semibold">
                              {t(`common.categories.${log.category}`, {
                                defaultValue: log.category,
                              })}
                            </span>{' '}
                            ·{' '}
                            {t(`common.muscles.${inferredMuscle}`, {
                              defaultValue: inferredMuscle,
                            })}{' '}
                            ·{' '}
                            <span className="tabular-nums">
                              {formatTurkishDate(log.performedDate, locale)}
                            </span>
                          </p>
                          <p className="font-semibold text-[#e2e8f0] truncate mt-0.5">
                            {log.routineTitle}
                          </p>
                        </div>
                        <span className="text-[#cbd5e1] tabular-nums shrink-0 font-medium">
                          {t('workouts.charts.setsMinutes', {
                            sets: log.completedSets,
                            minutes: log.durationMin,
                          })}{' '}
                          · {log.weightKg} kg
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* İlerleme & Ölçüm Notları */}
          {(onSaveProgressNote || memberNotes.length > 0) && (
            <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#e2e8f0] inline-flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#00ff66]" />
                    <span>
                      {t('trainer.members.progressNotesTitle', {
                        count: memberNotes.length,
                      })}
                    </span>
                  </h3>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    {t('trainer.members.progressNotesDesc')}
                  </p>
                </div>
              </div>

              {onSaveProgressNote && (
                <form
                  onSubmit={handleSaveNoteSubmit}
                  className="space-y-3 bg-[#121416] border border-white/[0.07] rounded-xl p-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] text-[#94a3b8] mb-1">
                        {t('trainer.members.noteTitleLabel')}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                        placeholder={t('trainer.members.noteTitlePlaceholder')}
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-[#94a3b8] mb-1">
                        {t('trainer.members.noteDateLabel')}
                      </label>
                      <input
                        type="date"
                        required
                        value={noteDate}
                        onChange={(e) => setNoteDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#94a3b8] mb-1">
                        {t('trainer.members.noteWeightLabel')}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={20}
                        max={400}
                        value={noteWeightKg}
                        onChange={(e) => setNoteWeightKg(e.target.value)}
                        placeholder={t('trainer.members.noteWeightPlaceholder')}
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#94a3b8] mb-1">
                        {t('trainer.members.noteVisibilityLabel')}
                      </label>
                      <select
                        value={noteVisibility}
                        onChange={(e) =>
                          setNoteVisibility(
                            e.target.value as 'shared' | 'trainer_only'
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0]"
                      >
                        <option value="shared">
                          {t('trainer.members.visShared')}
                        </option>
                        <option value="trainer_only">
                          {t('trainer.members.visTrainerOnly')}
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7">
                      <label className="block text-[11px] text-[#94a3b8] mb-1">
                        {t('trainer.members.noteObservationLabel')}
                      </label>
                      <textarea
                        rows={2}
                        required
                        minLength={5}
                        maxLength={1000}
                        value={noteObservation}
                        onChange={(e) => setNoteObservation(e.target.value)}
                        placeholder={t(
                          'trainer.members.noteObservationPlaceholder'
                        )}
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0]"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] text-[#94a3b8] mb-1">
                        {t('trainer.members.noteNextTargetLabel')}
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={noteNextTarget}
                        onChange={(e) => setNoteNextTarget(e.target.value)}
                        placeholder={t(
                          'trainer.members.noteNextTargetPlaceholder'
                        )}
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {noteStatusMsg ? (
                      <span className="text-xs font-medium text-[#00ff66]">
                        {noteStatusMsg}
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#94a3b8]">
                        {t('trainer.members.noteShareHint')}
                      </span>
                    )}
                    <div className="flex items-center gap-2">
                      {editingNoteId && (
                        <button
                          type="button"
                          onClick={resetNoteForm}
                          className="px-3 py-1.5 rounded-lg bg-[#1a1d20] text-xs text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={Boolean(busyKey)}
                        className="px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] cursor-pointer disabled:opacity-50"
                      >
                        {editingNoteId
                          ? t('trainer.members.updateNoteBtn')
                          : t('trainer.members.saveNoteBtn')}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {memberNotes.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {memberNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="text-[#94a3b8] tabular-nums">
                              {formatTurkishDate(note.noteDate, locale)}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium ${
                                note.visibility === 'shared'
                                  ? 'bg-[#00ff66]/15 text-[#00ff66]'
                                  : 'bg-white/[0.08] text-[#94a3b8]'
                              }`}
                            >
                              {note.visibility === 'shared' ? (
                                <>
                                  <Eye className="w-3 h-3" />
                                  <span>{t('trainer.members.badgeShared')}</span>
                                </>
                              ) : (
                                <>
                                  <Lock className="w-3 h-3" />
                                  <span>{t('trainer.members.badgePrivate')}</span>
                                </>
                              )}
                            </span>
                            {typeof note.weightKgSnapshot === 'number' && (
                              <span className="text-sky-300 font-semibold tabular-nums">
                                {note.weightKgSnapshot} kg
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-[#e2e8f0] mt-1">
                            {note.milestoneTitle}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1">
                          {onSaveProgressNote && (
                            <button
                              type="button"
                              onClick={() => handleEditNote(note)}
                              aria-label={t('trainer.members.editNoteAria')}
                              className="p-1.5 rounded bg-[#1a1d20] text-[#94a3b8] hover:text-[#00ff66] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeleteProgressNote && (
                            <button
                              type="button"
                              disabled={busyKey === note.id}
                              onClick={() => void onDeleteProgressNote(note.id)}
                              aria-label={t('trainer.members.deleteNoteAria')}
                              className="p-1.5 rounded bg-[#1a1d20] text-[#94a3b8] hover:text-red-400 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-[#cbd5e1] leading-relaxed">
                        {note.observation}
                      </p>
                      {note.nextTarget && (
                        <p className="text-[11px] text-[#00ff66]">
                          {t('trainer.members.nextTargetPrefix', {
                            target: note.nextTarget,
                          })}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
