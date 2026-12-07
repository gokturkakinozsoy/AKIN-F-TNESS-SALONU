import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AdminUserOption } from '../../hooks/useAdminPanelData';
import type { TrainerAssignmentDoc } from '../../types/fitness';

interface TrainerAdminTabProps {
  registeredUsers: AdminUserOption[];
  assignments: TrainerAssignmentDoc[];
  loading: boolean;
  busyKey: string | null;
  onUpdateUserRole: (
    targetUserId: string,
    nextRole: 'kullanici' | 'antrenor'
  ) => Promise<void>;
  onAssignTrainer: (params: {
    memberId: string;
    memberName: string;
    trainerId: string;
    trainerName: string;
    specialty?: string;
    status: 'aktif' | 'pasif';
    isExisting: boolean;
  }) => Promise<void>;
  onRemoveAssignment: (memberId: string) => Promise<void>;
}

const SPECIALTY_PRESETS = [
  'Hipertrofi & Kuvvet',
  'Yağ Yakımı & Kondisyon',
  'Fonksiyonel & Mobilite',
  'Başlangıç Oryantasyon',
];

export default function TrainerAdminTab({
  registeredUsers,
  assignments,
  loading,
  busyKey,
  onUpdateUserRole,
  onAssignTrainer,
  onRemoveAssignment,
}: TrainerAdminTabProps) {
  const { t } = useTranslation();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedTrainerId, setSelectedTrainerId] = useState('');
  const [specialty, setSpecialty] = useState('Hipertrofi & Kuvvet');
  const [formMsg, setFormMsg] = useState('');
  const [formError, setFormError] = useState('');

  const trainers = useMemo(
    () => registeredUsers.filter((u) => u.rol === 'antrenor'),
    [registeredUsers]
  );

  const members = useMemo(
    () => registeredUsers.filter((u) => u.rol === 'kullanici'),
    [registeredUsers]
  );

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase('tr-TR');
    if (!q) return registeredUsers;
    return registeredUsers.filter(
      (u) =>
        u.displayName.toLocaleLowerCase('tr-TR').includes(q) ||
        u.userId.toLocaleLowerCase('tr-TR').includes(q) ||
        u.rol.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [registeredUsers, searchTerm]);

  const assignmentByMemberId = useMemo(() => {
    const map = new Map<string, TrainerAssignmentDoc>();
    for (const item of assignments) {
      map.set(item.memberId, item);
    }
    return map;
  }, [assignments]);

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg('');
    setFormError('');

    const member = members.find((m) => m.userId === selectedMemberId);
    const trainer = trainers.find((tr) => tr.userId === selectedTrainerId);

    if (!member) {
      setFormError(t('admin.trainers.errSelectMember'));
      return;
    }
    if (!trainer) {
      setFormError(t('admin.trainers.errSelectTrainer'));
      return;
    }

    const existing = assignmentByMemberId.has(member.userId);
    await onAssignTrainer({
      memberId: member.userId,
      memberName: member.displayName,
      trainerId: trainer.userId,
      trainerName: trainer.displayName,
      specialty,
      status: 'aktif',
      isExisting: existing,
    });

    setFormMsg(
      t('admin.trainers.assignedSuccess', {
        member: member.displayName,
        trainer: trainer.displayName,
      })
    );
  };

  return (
    <div className="space-y-8">
      {/* Üst Özet */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5">
          <span className="text-xs text-[#94a3b8] block mb-1">
            {t('admin.trainers.activeTrainersLabel')}
          </span>
          <p className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
            {t('admin.trainers.trainersCount', { count: trainers.length })}
          </p>
        </div>
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5">
          <span className="text-xs text-[#94a3b8] block mb-1">
            {t('admin.trainers.memberAssignmentsLabel')}
          </span>
          <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
            {t('admin.trainers.activeCount', {
              count: assignments.filter((a) => a.status === 'aktif').length,
            })}
          </p>
        </div>
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5">
          <span className="text-xs text-[#94a3b8] block mb-1">
            {t('admin.trainers.totalRegisteredMembersLabel')}
          </span>
          <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
            {t('admin.trainers.membersCount', { count: members.length })}
          </p>
        </div>
      </div>

      {/* Üye -> Antrenör Atama Formu */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="border-b border-white/[0.08] pb-3">
          <h2 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#00ff66]" />
            <span>{t('admin.trainers.assignTitle')}</span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            {t('admin.trainers.assignDesc')}
          </p>
        </div>

        <form
          onSubmit={handleAssignSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-4">
            <label
              htmlFor="assign-member-select"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('admin.trainers.selectMemberLabel')}
            </label>
            <select
              id="assign-member-select"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
            >
              <option value="">{t('admin.trainers.selectMemberOpt')}</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName} ({m.userId.slice(0, 6)})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="assign-trainer-select"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('admin.trainers.selectTrainerLabel')}
            </label>
            <select
              id="assign-trainer-select"
              value={selectedTrainerId}
              onChange={(e) => setSelectedTrainerId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
            >
              <option value="">
                {trainers.length === 0
                  ? t('admin.trainers.assignFirstTrainerHint')
                  : t('admin.trainers.selectTrainerOpt')}
              </option>
              {trainers.map((tr) => (
                <option key={tr.userId} value={tr.userId}>
                  {tr.displayName}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="assign-specialty-select"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('admin.trainers.specialtyLabel')}
            </label>
            <select
              id="assign-specialty-select"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
            >
              {SPECIALTY_PRESETS.map((sp) => (
                <option key={sp} value={sp}>
                  {t(`admin.trainers.specialties.${sp}`, { defaultValue: sp })}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busyKey === `assign_${selectedMemberId}`}
              className="w-full px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50"
            >
              {t('admin.trainers.saveAssignmentBtn')}
            </button>
          </div>
        </form>

        {formError && (
          <p className="text-xs text-amber-400" role="alert">
            {formError}
          </p>
        )}
        {formMsg && (
          <p
            className="text-xs text-[#00ff66] inline-flex items-center gap-1.5"
            role="status"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{formMsg}</span>
          </p>
        )}
      </div>

      {/* Aktif Antrenör Atamaları Listesi */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#e2e8f0]">
            {t('admin.trainers.assignmentsListTitle')}
          </h3>
          <span className="text-xs text-[#94a3b8] tabular-nums">
            {t('admin.trainers.recordsCount', { count: assignments.length })}
          </span>
        </div>

        {loading ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('admin.trainers.loadingAssignments')}
          </p>
        ) : assignments.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('admin.trainers.emptyAssignments')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {assignments.map((item) => {
              const isBusy = busyKey === `assign_${item.memberId}`;
              return (
                <div
                  key={item.memberId}
                  className="p-4 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                      <span
                        className={`font-semibold ${
                          item.status === 'aktif'
                            ? 'text-[#00ff66]'
                            : 'text-amber-400'
                        }`}
                      >
                        {item.status === 'aktif'
                          ? t('admin.trainers.statusActive')
                          : t('admin.trainers.statusPassive')}
                      </span>
                      {item.specialty && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t(`admin.trainers.specialties.${item.specialty}`, {
                              defaultValue: item.specialty,
                            })}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {t('admin.trainers.assignedByPrefix', {
                          name: item.assignedBy,
                        })}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#e2e8f0]">
                      {t('admin.trainers.memberPrefix')} {item.memberName}{' '}
                      <span className="text-[#94a3b8] font-normal">→</span>{' '}
                      {t('admin.trainers.trainerPrefix')}{' '}
                      <span className="text-[#00ff66]">{item.trainerName}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onAssignTrainer({
                          memberId: item.memberId,
                          memberName: item.memberName,
                          trainerId: item.trainerId,
                          trainerName: item.trainerName,
                          specialty: item.specialty,
                          status: item.status === 'aktif' ? 'pasif' : 'aktif',
                          isExisting: true,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] cursor-pointer disabled:opacity-50"
                    >
                      {item.status === 'aktif'
                        ? t('admin.trainers.setPassiveBtn')
                        : t('admin.trainers.setActiveBtn')}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRemoveAssignment(item.memberId)}
                      aria-label={t('admin.trainers.removeAssignmentAria', {
                        name: item.memberName,
                      })}
                      className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#94a3b8] hover:text-red-400 hover:border-red-500/40 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Kullanıcı Rol Yönetimi (Üye <-> Antrenör) */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#00ff66]" />
              <span>{t('admin.trainers.roleMgmtTitle')}</span>
            </h3>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('admin.trainers.roleMgmtDesc')}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('admin.trainers.searchUserPlaceholder')}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] placeholder-[#94a3b8]/60 focus:outline-none focus:border-[#00ff66]"
            />
          </div>
        </div>

        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
          {filteredUsers.map((u) => {
            const isRoleBusy = busyKey === `role_${u.userId}`;
            const assigned = assignmentByMemberId.get(u.userId);
            return (
              <div
                key={u.userId}
                className="px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                    <span
                      className={`font-semibold ${
                        u.rol === 'yonetici'
                          ? 'text-[#00ff66]'
                          : u.rol === 'antrenor'
                          ? 'text-[#38bdf8]'
                          : 'text-[#e2e8f0]'
                      }`}
                    >
                      {t(`admin.trainers.roles.${u.rol}`, {
                        defaultValue: u.rol,
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">
                      {u.userId.slice(0, 10)}
                    </span>
                    {assigned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t('admin.trainers.trainerOfMember', {
                            name: assigned.trainerName,
                          })}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#e2e8f0]">
                    {u.displayName}
                  </p>
                </div>

                {u.rol !== 'yonetici' ? (
                  <button
                    type="button"
                    disabled={isRoleBusy}
                    onClick={() =>
                      onUpdateUserRole(
                        u.userId,
                        u.rol === 'antrenor' ? 'kullanici' : 'antrenor'
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 self-start sm:self-center ${
                      u.rol === 'antrenor'
                        ? 'bg-[#1a1d20] border-amber-500/35 text-amber-300 hover:border-amber-400'
                        : 'bg-[#00ff66]/10 border-[#00ff66]/40 text-[#00ff66] hover:bg-[#00ff66] hover:text-[#121416]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>
                      {isRoleBusy
                        ? t('admin.trainers.updatingRole')
                        : u.rol === 'antrenor'
                        ? t('admin.trainers.demoteToMemberBtn')
                        : t('admin.trainers.promoteToTrainerBtn')}
                    </span>
                  </button>
                ) : (
                  <span className="text-xs text-[#94a3b8]">
                    {t('admin.trainers.systemAdminLabel')}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
