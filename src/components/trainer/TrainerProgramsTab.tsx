import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Dumbbell,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  GoalId,
  LevelType,
  RoutineCategory,
  TrainerAssignmentDoc,
  TrainerProgramDoc,
  TrainerProgramStatus,
} from '../../types/fitness';
import type { SaveTrainerProgramInput } from '../../hooks/useTrainerData';
import { getLocalizedEquipmentList } from '../../data/equipmentLocalized';

interface TrainerProgramsTabProps {
  activeAssignments: TrainerAssignmentDoc[];
  selectedMemberId: string;
  programs: TrainerProgramDoc[];
  loading: boolean;
  busyKey: string | null;
  actionError: string;
  onSaveProgram: (input: SaveTrainerProgramInput) => Promise<boolean>;
  onAssignProgramToMembers?: (
    memberIds: string[],
    templateInput: Omit<
      SaveTrainerProgramInput,
      'programId' | 'memberId' | 'memberName'
    >
  ) => Promise<number>;
  onDeleteProgram: (programId: string) => Promise<void>;
}

const GOALS: Array<{ id: GoalId; label: string }> = [
  { id: 'kas-gelistirme', label: 'Kas Gelişimi & Kuvvet' },
  { id: 'kilo-verme', label: 'Yağ Yakımı & Kondisyon' },
  { id: 'form-koruma', label: 'Form Koruma & Zindelik' },
  { id: 'baslangic', label: 'Spora Yeni Başlıyorum' },
];

const LEVELS: LevelType[] = ['Başlangıç', 'Orta', 'İleri'];
const CATEGORIES: RoutineCategory[] = ['Kuvvet', 'Kardiyo', 'Isınma', 'Esneklik'];
const STATUSES: Array<{ id: TrainerProgramStatus; labelKey: string }> = [
  { id: 'aktif', labelKey: 'trainer.programs.statusActiveOpt' },
  { id: 'taslak', labelKey: 'trainer.programs.statusDraftOpt' },
  { id: 'tamamlandı', labelKey: 'trainer.programs.statusCompletedOpt' },
];

const PROGRAM_TEMPLATES: Array<{
  id: string;
  labelKey: string;
  title: string;
  titleEn: string;
  goal: GoalId;
  level: LevelType;
  category: RoutineCategory;
  durationMin: number;
  weeklyDays: number;
  equipments: string;
  equipmentsEn: string;
  exercises: string;
  exercisesEn: string;
  trainerNotes: string;
  trainerNotesEn: string;
}> = [
  {
    id: 'hypertrophy-upper',
    labelKey: 'trainer.programs.tplHypertrophy',
    title: '4 Günlük Üst & Alt Vücut Hipertrofi Bloğu',
    titleEn: '4-Day Upper & Lower Hypertrophy Block',
    goal: 'kas-gelistirme',
    level: 'Orta',
    category: 'Kuvvet',
    durationMin: 55,
    weeklyDays: 4,
    equipments: 'Bench Press, Lat Pulldown, Serbest Dambıl, Squat Rack',
    equipmentsEn: 'Bench Press, Lat Pulldown, Free Dumbbells, Squat Rack',
    exercises:
      'Incline Dumbbell Press · 4x10 · 90 sn dinlenme\nLat Pulldown · 4x12 · 75 sn dinlenme\nSquat · 4x8 · 120 sn dinlenme\nCable Lateral Raise · 3x15 · 45 sn dinlenme',
    exercisesEn:
      'Incline Dumbbell Press · 4x10 · 90 sec rest\nLat Pulldown · 4x12 · 75 sec rest\nSquat · 4x8 · 120 sec rest\nCable Lateral Raise · 3x15 · 45 sec rest',
    trainerNotes:
      'Her son sette 1-2 tekrar rezerv (RIR 1-2) bırakarak progresif yükleme uygulayın.',
    trainerNotesEn:
      'Apply progressive overload while keeping 1–2 reps in reserve (RIR 1–2) on final sets.',
  },
  {
    id: 'fat-loss-circuit',
    labelKey: 'trainer.programs.tplFatLoss',
    title: 'Yüksek Tempolu Metabolik Devre Programı',
    titleEn: 'High-Tempo Metabolic Circuit Program',
    goal: 'kilo-verme',
    level: 'Orta',
    category: 'Kardiyo',
    durationMin: 40,
    weeklyDays: 3,
    equipments: 'Koşu Bandı, Kürek Makinesi, Serbest Dambıl',
    equipmentsEn: 'Treadmill, Rowing Machine, Free Dumbbells',
    exercises:
      'Kürek Makinesi · 3x500m · 60 sn dinlenme\nDumbbell Goblet Squat · 4x15 · 45 sn dinlenme\nDumbbell Thruster · 3x12 · 45 sn dinlenme\nİnterval Koşu Bandı · 15 dk (1 dk hızlı / 1 dk tempolu yürüyüş)',
    exercisesEn:
      'Rowing Machine · 3x500m · 60 sec rest\nDumbbell Goblet Squat · 4x15 · 45 sec rest\nDumbbell Thruster · 3x12 · 45 sec rest\nTreadmill Intervals · 15 min (1 min fast / 1 min brisk walk)',
    trainerNotes:
      'Set aralarını 45 saniyenin altında tutmaya çalışın, su tüketimini artırın.',
    trainerNotesEn:
      'Keep rest intervals under 45 seconds and stay well hydrated.',
  },
  {
    id: 'starter-fullbody',
    labelKey: 'trainer.programs.tplStarter',
    title: 'Temel Tüm Vücut Adaptasyon Programı',
    titleEn: 'Foundational Full-Body Adaptation Program',
    goal: 'baslangic',
    level: 'Başlangıç',
    category: 'Kuvvet',
    durationMin: 45,
    weeklyDays: 3,
    equipments: 'Leg Press, Chest Press Makinesi, Seated Row',
    equipmentsEn: 'Leg Press, Chest Press Machine, Seated Row',
    exercises:
      'Leg Press · 3x12 · 75 sn dinlenme\nChest Press Makinesi · 3x12 · 60 sn dinlenme\nSeated Row · 3x12 · 60 sn dinlenme\nPlank · 3x30 sn · 45 sn dinlenme',
    exercisesEn:
      'Leg Press · 3x12 · 75 sec rest\nChest Press Machine · 3x12 · 60 sec rest\nSeated Row · 3x12 · 60 sec rest\nPlank · 3x30 sec · 45 sec rest',
    trainerNotes:
      'İlk 3 hafta ağırlık artırmadan önce kontrollü tempo (2 sn iniş) ve tam eklem açıklığına odaklanın.',
    trainerNotesEn:
      'For the first 3 weeks, prioritize controlled tempo (2s eccentric) and full range of motion before adding load.',
  },
];

export default function TrainerProgramsTab({
  activeAssignments,
  selectedMemberId,
  programs,
  loading,
  busyKey,
  actionError,
  onSaveProgram,
  onAssignProgramToMembers,
  onDeleteProgram,
}: TrainerProgramsTabProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const localizedEquipments = getLocalizedEquipmentList(i18n.language);

  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string>(selectedMemberId);
  const [batchMode, setBatchMode] = useState(false);
  const [selectedBatchMemberIds, setSelectedBatchMemberIds] = useState<
    string[]
  >([]);
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState<GoalId>('kas-gelistirme');
  const [level, setLevel] = useState<LevelType>('Orta');
  const [category, setCategory] = useState<RoutineCategory>('Kuvvet');
  const [durationMin, setDurationMin] = useState<number>(50);
  const [weeklyDays, setWeeklyDays] = useState<number>(4);
  const [equipmentsText, setEquipmentsText] = useState(() =>
    isEn
      ? 'Bench Press, Cable Crossover, Free Dumbbells'
      : 'Bench Press, Cable Crossover, Serbest Dambıl'
  );
  const [exercisesText, setExercisesText] = useState(() =>
    isEn
      ? 'Incline Barbell Press · 4x10 · 90 sec rest\nFlat Dumbbell Fly · 3x12 · 60 sec rest\nCable Crossover · 3x15 · 45 sec rest'
      : 'Incline Barbell Press · 4x10 · 90 sn dinlenme\nFlat Dumbbell Fly · 3x12 · 60 sn dinlenme\nCable Crossover · 3x15 · 45 sn dinlenme'
  );
  const [trainerNotes, setTrainerNotes] = useState('');
  const [status, setStatus] = useState<TrainerProgramStatus>('aktif');
  const [filterMemberId, setFilterMemberId] = useState<string>('ALL');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!editingProgramId && selectedMemberId) {
      setMemberId(selectedMemberId);
    }
  }, [selectedMemberId, editingProgramId]);

  const resetForm = () => {
    setEditingProgramId(null);
    setBatchMode(false);
    setSelectedBatchMemberIds([]);
    setMemberId(selectedMemberId || activeAssignments[0]?.memberId || '');
    setTitle('');
    setGoal('kas-gelistirme');
    setLevel('Orta');
    setCategory('Kuvvet');
    setDurationMin(50);
    setWeeklyDays(4);
    setEquipmentsText(
      isEn
        ? 'Bench Press, Cable Crossover, Free Dumbbells'
        : 'Bench Press, Cable Crossover, Serbest Dambıl'
    );
    setExercisesText(
      isEn
        ? 'Incline Barbell Press · 4x10 · 90 sec rest\nFlat Dumbbell Fly · 3x12 · 60 sec rest'
        : 'Incline Barbell Press · 4x10 · 90 sn dinlenme\nFlat Dumbbell Fly · 3x12 · 60 sn dinlenme'
    );
    setTrainerNotes('');
    setStatus('aktif');
  };

  const applyTemplate = (tplId: string) => {
    const tpl = PROGRAM_TEMPLATES.find((item) => item.id === tplId);
    if (!tpl) return;
    setTitle(isEn ? tpl.titleEn : tpl.title);
    setGoal(tpl.goal);
    setLevel(tpl.level);
    setCategory(tpl.category);
    setDurationMin(tpl.durationMin);
    setWeeklyDays(tpl.weeklyDays);
    setEquipmentsText(isEn ? tpl.equipmentsEn : tpl.equipments);
    setExercisesText(isEn ? tpl.exercisesEn : tpl.exercises);
    setTrainerNotes(isEn ? tpl.trainerNotesEn : tpl.trainerNotes);
  };

  const toggleBatchMember = (mId: string) => {
    setSelectedBatchMemberIds((prev) =>
      prev.includes(mId) ? prev.filter((id) => id !== mId) : [...prev, mId]
    );
  };

  const handleLoadForEdit = (prog: TrainerProgramDoc) => {
    setSuccessMsg('');
    setEditingProgramId(prog.id);
    setBatchMode(false);
    setMemberId(prog.memberId);
    setTitle(prog.title);
    setGoal(prog.goal);
    setLevel(prog.level);
    setCategory(prog.category);
    setDurationMin(prog.durationMin);
    setWeeklyDays(prog.weeklyDays);
    setEquipmentsText((prog.equipments || []).join(', '));
    setExercisesText((prog.exercises || []).join('\n'));
    setTrainerNotes(prog.trainerNotes || '');
    setStatus(prog.status);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddQuickEquipment = (eqName: string) => {
    const current = equipmentsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!current.includes(eqName)) {
      setEquipmentsText([...current, eqName].join(', '));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');

    const equipments = equipmentsText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const exercises = exercisesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (batchMode && !editingProgramId && onAssignProgramToMembers) {
      const assignedCount = await onAssignProgramToMembers(
        selectedBatchMemberIds,
        {
          title,
          goal,
          level,
          category,
          durationMin,
          weeklyDays,
          equipments,
          exercises,
          trainerNotes,
          status,
        }
      );
      if (assignedCount > 0) {
        setSuccessMsg(
          t('trainer.programs.batchAssignedSuccess', {
            title,
            count: assignedCount,
          })
        );
        resetForm();
      }
      return;
    }

    const targetMember = activeAssignments.find((a) => a.memberId === memberId);
    if (!targetMember) return;

    const ok = await onSaveProgram({
      programId: editingProgramId || undefined,
      memberId: targetMember.memberId,
      memberName: targetMember.memberName,
      title,
      goal,
      level,
      category,
      durationMin,
      weeklyDays,
      equipments,
      exercises,
      trainerNotes,
      status,
    });

    if (ok) {
      setSuccessMsg(
        editingProgramId
          ? t('trainer.programs.updatedSuccess', { title })
          : t('trainer.programs.createdSuccess', {
              member: targetMember.memberName,
              title,
            })
      );
      resetForm();
    }
  };

  const visiblePrograms = programs.filter((p) =>
    filterMemberId === 'ALL' ? true : p.memberId === filterMemberId
  );

  return (
    <div className="space-y-8">
      {/* Program Oluşturma / Düzenleme Formu */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#00ff66]" />
              <span>
                {editingProgramId
                  ? t('trainer.programs.formTitleEdit')
                  : t('trainer.programs.formTitleCreate')}
              </span>
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('trainer.programs.formSubtitle')}
            </p>
          </div>
          {editingProgramId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#94a3b8] hover:text-[#e2e8f0] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('trainer.programs.cancelEdit')}</span>
            </button>
          )}
        </div>

        {activeAssignments.length === 0 ? (
          <p className="text-xs text-amber-300">
            {t('trainer.programs.noMembersWarning')}
          </p>
        ) : (
          <>
            {/* Hazır Program Şablonları + Çoklu Üye Modu */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#121416] border border-white/[0.06] rounded-xl p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#00ff66] inline-flex items-center gap-1 mr-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t('trainer.programs.quickTemplatesLabel')}
                </span>
                {PROGRAM_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className="px-2.5 py-1 rounded-md bg-[#1a1d20] border border-white/[0.08] text-[11px] text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] cursor-pointer"
                  >
                    {t(tpl.labelKey)}
                  </button>
                ))}
              </div>

              {!editingProgramId &&
                onAssignProgramToMembers &&
                activeAssignments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setBatchMode((prev) => {
                        const next = !prev;
                        if (next && selectedBatchMemberIds.length === 0 && memberId) {
                          setSelectedBatchMemberIds([memberId]);
                        }
                        return next;
                      });
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto ${
                      batchMode
                        ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                        : 'bg-[#1a1d20] border-white/[0.1] text-[#94a3b8] hover:text-[#e2e8f0]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      {batchMode
                        ? t('trainer.programs.singleMemberBtn')
                        : t('trainer.programs.batchMemberBtn')}
                    </span>
                  </button>
                )}
            </div>

            {batchMode && !editingProgramId && (
              <div className="bg-[#121416] border border-[#00ff66]/25 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#e2e8f0]">
                    {t('trainer.programs.selectMembersCount', {
                      count: selectedBatchMemberIds.length,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBatchMemberIds(
                        selectedBatchMemberIds.length === activeAssignments.length
                          ? []
                          : activeAssignments.map((a) => a.memberId)
                      )
                    }
                    className="text-[11px] text-[#00ff66] hover:underline cursor-pointer"
                  >
                    {selectedBatchMemberIds.length === activeAssignments.length
                      ? t('trainer.programs.clearSelection')
                      : t('trainer.programs.selectAll')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeAssignments.map((a) => {
                    const checked = selectedBatchMemberIds.includes(a.memberId);
                    return (
                      <label
                        key={a.memberId}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                          checked
                            ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#e2e8f0]'
                            : 'bg-[#1a1d20] border-white/[0.08] text-[#94a3b8]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBatchMember(a.memberId)}
                          className="accent-[#00ff66]"
                        />
                        <span>{a.memberName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              {!batchMode && (
                <div className="sm:col-span-4">
                  <label
                    htmlFor="tp-member"
                    className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                  >
                    {t('trainer.programs.targetMemberLabel')}
                  </label>
                  <select
                    id="tp-member"
                    disabled={Boolean(editingProgramId)}
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] disabled:opacity-60"
                  >
                    {activeAssignments.map((a) => (
                      <option key={a.memberId} value={a.memberId}>
                        {a.memberName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="sm:col-span-5">
                <label
                  htmlFor="tp-title"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.titleLabel')}
                </label>
                <input
                  id="tp-title"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('trainer.programs.titlePlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="tp-status"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.statusLabel')}
                </label>
                <select
                  id="tp-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as TrainerProgramStatus)
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {t(s.labelKey)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="tp-goal"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.goalLabel')}
                </label>
                <select
                  id="tp-goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as GoalId)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {GOALS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {t(`common.goals.${g.id}`, { defaultValue: g.label })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="tp-level"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.levelLabel')}
                </label>
                <select
                  id="tp-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as LevelType)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {t(`common.levels.${l}`, { defaultValue: l })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="tp-category"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.categoryLabel')}
                </label>
                <select
                  id="tp-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RoutineCategory)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`common.categories.${c}`, { defaultValue: c })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="tp-duration"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.durationLabel')}
                </label>
                <input
                  id="tp-duration"
                  type="number"
                  min={5}
                  max={300}
                  required
                  value={durationMin}
                  onChange={(e) => setDurationMin(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="tp-days"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.weeklyDaysLabel')}
                </label>
                <input
                  id="tp-days"
                  type="number"
                  min={1}
                  max={7}
                  required
                  value={weeklyDays}
                  onChange={(e) => setWeeklyDays(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="tp-equipments"
                className="block text-xs font-medium text-[#e2e8f0]"
              >
                {t('trainer.programs.equipmentsLabel')}
              </label>
              <input
                id="tp-equipments"
                type="text"
                required
                value={equipmentsText}
                onChange={(e) => setEquipmentsText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {localizedEquipments.slice(0, 8).map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => handleAddQuickEquipment(eq.name)}
                    className="px-2.5 py-1 rounded-md bg-[#121416] border border-white/[0.08] text-[11px] text-[#94a3b8] hover:text-[#00ff66] hover:border-[#00ff66]/40 cursor-pointer"
                  >
                    + {eq.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="tp-exercises"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.exercisesLabel')}
                </label>
                <textarea
                  id="tp-exercises"
                  rows={5}
                  required
                  value={exercisesText}
                  onChange={(e) => setExercisesText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div>
                <label
                  htmlFor="tp-notes"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.programs.notesLabel')}
                </label>
                <textarea
                  id="tp-notes"
                  rows={5}
                  maxLength={500}
                  value={trainerNotes}
                  onChange={(e) => setTrainerNotes(e.target.value)}
                  placeholder={t('trainer.programs.notesPlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
                />
              </div>
            </div>

            {actionError && (
              <p className="text-xs text-amber-400" role="alert">
                {actionError}
              </p>
            )}
            {successMsg && (
              <p
                className="text-xs text-[#00ff66] inline-flex items-center gap-1.5"
                role="status"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMsg}</span>
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={Boolean(busyKey)}
                className="px-5 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {editingProgramId
                    ? t('trainer.programs.updateBtn')
                    : batchMode
                    ? t('trainer.programs.batchAssignBtn', {
                        count: selectedBatchMemberIds.length,
                      })
                    : t('trainer.programs.saveBtn')}
                </span>
              </button>
            </div>
          </>
        )}
      </form>

      {/* Hazırlanan Programlar Listesi */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#e2e8f0]">
              {t('trainer.programs.listTitle', {
                count: visiblePrograms.length,
              })}
            </h3>
            <p className="text-xs text-[#94a3b8]">
              {t('trainer.programs.listSubtitle')}
            </p>
          </div>

          <select
            aria-label={t('trainer.programs.filterByMemberAria')}
            value={filterMemberId}
            onChange={(e) => setFilterMemberId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
          >
            <option value="ALL">
              {t('trainer.programs.allAssignedMembers')}
            </option>
            {activeAssignments.map((a) => (
              <option key={a.memberId} value={a.memberId}>
                {a.memberName}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('trainer.programs.loadingPrograms')}
          </p>
        ) : visiblePrograms.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-6 text-center">
            {t('trainer.programs.emptyPrograms')}
          </p>
        ) : (
          <div className="space-y-4">
            {visiblePrograms.map((prog) => {
              const isBusy = busyKey === prog.id;
              return (
                <article
                  key={prog.id}
                  className="p-5 rounded-lg bg-[#121416] border border-white/[0.08] space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                        <span
                          className={`font-semibold ${
                            prog.status === 'aktif'
                              ? 'text-[#00ff66]'
                              : prog.status === 'tamamlandı'
                              ? 'text-[#38bdf8]'
                              : 'text-amber-300'
                          }`}
                        >
                          {prog.status === 'aktif'
                            ? t('trainer.programs.statusActive')
                            : prog.status === 'tamamlandı'
                            ? t('trainer.programs.statusCompleted')
                            : t('trainer.programs.statusDraft')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#e2e8f0] font-medium">
                          {t('trainer.programs.memberPrefix', {
                            name: prog.memberName,
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {t(`common.categories.${prog.category}`, {
                            defaultValue: prog.category,
                          })}{' '}
                          ·{' '}
                          {t(`common.levels.${prog.level}`, {
                            defaultValue: prog.level,
                          })}{' '}
                          · {prog.durationMin} {t('common.minShort')} ·{' '}
                          {t('trainer.programs.weeklyDaysText', {
                            count: prog.weeklyDays,
                          })}
                        </span>
                      </div>
                      <h4 className="text-lg font-bold text-[#e2e8f0]">
                        {prog.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 self-start">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLoadForEdit(prog)}
                        className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{t('common.edit')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDeleteProgram(prog.id)}
                        aria-label={t('trainer.programs.deleteProgramAria', {
                          title: prog.title,
                        })}
                        className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#94a3b8] hover:text-red-400 hover:border-red-500/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#94a3b8]">
                    {t('trainer.programs.equipmentsPrefix')}{' '}
                    <span className="text-[#e2e8f0]">
                      {(prog.equipments || []).join(', ')}
                    </span>
                  </p>

                  <ol className="list-decimal list-inside space-y-1 text-xs text-[#cbd5e1] border-t border-white/[0.06] pt-3">
                    {(prog.exercises || []).map((ex, idx) => (
                      <li key={idx}>{ex}</li>
                    ))}
                  </ol>

                  {prog.trainerNotes && (
                    <p className="text-xs text-[#94a3b8] border-t border-white/[0.06] pt-2.5">
                      <strong className="text-[#e2e8f0]">
                        {t('trainer.programs.trainerNotePrefix')}
                      </strong>{' '}
                      {prog.trainerNotes}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
