import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Dumbbell,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { useTrainerData } from './hooks/useTrainerData';
import TrainerMembersTab from './components/trainer/TrainerMembersTab';
import TrainerProgramsTab from './components/trainer/TrainerProgramsTab';
import TrainerFeedbackTab from './components/trainer/TrainerFeedbackTab';
import TrainerAppointmentsTab from './components/trainer/TrainerAppointmentsTab';

type TrainerTab = 'members' | 'programs' | 'feedback' | 'appointments';

export default function TrainerPanelPage() {
  const { currentUser } = useAuth();
  if (!currentUser) return null;
  return <TrainerPanelContent user={currentUser} />;
}

function TrainerPanelContent({ user }: { user: User }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { userRole, userDisplayName: trainerDisplayName } = useAuth();
  const [activeTab, setActiveTab] = useState<TrainerTab>('members');

  const {
    resolvedTrainerName,
    activeAssignments,
    assignmentsLoading,
    selectedMemberId,
    setSelectedMemberId,
    selectedAssignment,
    memberProfile,
    memberWorkoutLogs,
    memberWeightLogs,
    memberProgressLoading,
    programs,
    programsLoading,
    feedbacks,
    feedbacksLoading,
    progressNotes,
    appointments,
    appointmentsLoading,
    pendingAppointmentRequestsCount,
    busyKey,
    actionError,
    saveProgram,
    assignProgramToMembers,
    deleteProgram,
    saveFeedback,
    deleteFeedback,
    saveProgressNote,
    deleteProgressNote,
    createAppointment,
    updateAppointment,
    deleteAppointment,
    sendMemberReminder,
  } = useTrainerData(user, userRole, trainerDisplayName);

  return (
    <section className="py-10 sm:py-16 lg:py-20 flex-1">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Üst Başlık */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5 inline-flex items-center gap-1.5">
              {userRole === 'yonetici' ? (
                <ShieldCheck className="w-4 h-4 shrink-0" />
              ) : (
                <UserCheck className="w-4 h-4 shrink-0" />
              )}
              <span>
                {userRole === 'yonetici'
                  ? t('trainer.eyebrowAdmin', { name: resolvedTrainerName })
                  : t('trainer.eyebrowTrainer', { name: resolvedTrainerName })}
              </span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('trainer.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('trainer.subtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            {t('common.backHome')}
          </button>
        </div>

        {/* Atanan Üyeler Hızlı Seçici Şeridi */}
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#00ff66]" />
              {t('trainer.assignedMembers')}
            </span>
            <span className="text-xs text-[#94a3b8] tabular-nums">
              {assignmentsLoading
                ? t('common.loading')
                : t('trainer.activeMembersCount', { count: activeAssignments.length })}
            </span>
          </div>

          {assignmentsLoading ? (
            <p className="text-xs text-[#94a3b8]">
              {t('trainer.loadingAssignments')}
            </p>
          ) : activeAssignments.length === 0 ? (
            <p className="text-xs text-[#94a3b8]">
              {t('trainer.noAssignments')}
            </p>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {activeAssignments.map((item) => {
                const isSelected = item.memberId === selectedAssignment?.memberId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedMemberId(item.memberId)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[#00ff66]/15 border-[#00ff66] text-[#00ff66]'
                        : 'bg-[#121416] border-white/[0.08] text-[#e2e8f0] hover:border-white/25'
                    }`}
                  >
                    <span className="w-5 h-5 rounded bg-white/[0.06] text-[10px] font-bold flex items-center justify-center uppercase">
                      {(item.memberName || t('common.member')).charAt(0)}
                    </span>
                    <span>{item.memberName}</span>
                    {userRole === 'yonetici' && item.trainerName && (
                      <span className="text-[11px] font-normal text-[#94a3b8]">
                        · {item.trainerName}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 4 Sekmeli Antrenör Navigasyonu */}
        <div className="flex flex-nowrap md:flex-wrap items-center gap-2 overflow-x-auto border-b border-white/[0.08] pb-4 -mx-2 px-2 md:mx-0 md:px-0">
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'members'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t('trainer.tabMembers')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'members'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {activeAssignments.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('programs')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'programs'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" />
            <span>{t('trainer.tabPrograms')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'programs'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {programs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'feedback'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{t('trainer.tabFeedback')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'feedback'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {feedbacks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('appointments')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'appointments'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('trainer.tabAppointments')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'appointments'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : pendingAppointmentRequestsCount > 0
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {pendingAppointmentRequestsCount > 0
                ? t('trainer.pendingRequestsCount', { count: pendingAppointmentRequestsCount })
                : appointments.length}
            </span>
          </button>
        </div>

        {/* Sekme İçerikleri */}
        {activeTab === 'members' ? (
          <TrainerMembersTab
            assignment={selectedAssignment}
            memberProfile={memberProfile}
            workoutLogs={memberWorkoutLogs}
            weightLogs={memberWeightLogs}
            progressNotes={progressNotes}
            loading={memberProgressLoading}
            busyKey={busyKey}
            onQuickAction={(targetTab) => setActiveTab(targetTab)}
            onSendReminder={sendMemberReminder}
            onSaveProgressNote={saveProgressNote}
            onDeleteProgressNote={deleteProgressNote}
          />
        ) : activeTab === 'programs' ? (
          <TrainerProgramsTab
            activeAssignments={activeAssignments}
            selectedMemberId={selectedAssignment?.memberId || selectedMemberId}
            programs={programs}
            loading={programsLoading}
            busyKey={busyKey}
            actionError={actionError}
            onSaveProgram={saveProgram}
            onAssignProgramToMembers={assignProgramToMembers}
            onDeleteProgram={deleteProgram}
          />
        ) : activeTab === 'feedback' ? (
          <TrainerFeedbackTab
            activeAssignments={activeAssignments}
            selectedMemberId={selectedAssignment?.memberId || selectedMemberId}
            feedbacks={feedbacks}
            loading={feedbacksLoading}
            busyKey={busyKey}
            actionError={actionError}
            onSaveFeedback={saveFeedback}
            onDeleteFeedback={deleteFeedback}
          />
        ) : (
          <TrainerAppointmentsTab
            activeAssignments={activeAssignments}
            selectedMemberId={selectedAssignment?.memberId || selectedMemberId}
            appointments={appointments}
            loading={appointmentsLoading}
            busyKey={busyKey}
            actionError={actionError}
            onCreateAppointment={createAppointment}
            onUpdateAppointment={updateAppointment}
            onDeleteAppointment={deleteAppointment}
          />
        )}
      </div>
    </section>
  );
}
