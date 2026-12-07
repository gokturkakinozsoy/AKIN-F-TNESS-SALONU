import React from 'react';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Calendar,
  CreditCard,
  DatabaseBackup,
  Dumbbell,
  History,
  QrCode,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { useGymStatus } from './contexts/GymStatusContext';
import { useAdminPanelData } from './hooks/useAdminPanelData';
import AdminOverviewStatsTab from './components/admin/AdminOverviewStatsTab';
import AppointmentsTab from './components/admin/AppointmentsTab';
import RoutinesModerationTab from './components/admin/RoutinesModerationTab';
import RoutinePreviewModal from './components/admin/RoutinePreviewModal';
import AiUsageStatsTab from './components/admin/AiUsageStatsTab';
import MembershipAdminTab from './components/admin/MembershipAdminTab';
import QrCheckInAdminTab from './components/admin/QrCheckInAdminTab';
import GroupClassesAdminTab from './components/admin/GroupClassesAdminTab';
import TrainerAdminTab from './components/admin/TrainerAdminTab';
import BackupAndReportsTab from './components/admin/BackupAndReportsTab';
import AdminAuditLogsTab from './components/admin/AdminAuditLogsTab';

export default function AdminPanelPage() {
  const { currentUser } = useAuth();
  if (!currentUser) return null;
  return <AdminPanelContent user={currentUser} />;
}

function AdminPanelContent({ user }: { user: User }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { userDisplayName: adminDisplayName } = useAuth();
  const { occupancy } = useGymStatus();
  const {
    activeTab,
    setActiveTab,
    loading,
    appointmentsLoading,
    allAppointments,
    pendingAppointmentsCount,
    busyAppointmentPath,
    appointmentNotificationBanner,
    aiUsageLogs,
    aiUsageLoading,
    userDisplayNames,
    registeredUsers,
    todayDateStr,
    aiUsageStats,
    pendingQueue,
    reviewedHistory,
    rejectionInputs,
    rejectionErrors,
    previewRoutine,
    setPreviewRoutine,
    busyId,
    resolvedAdminName,
    adminPackages,
    adminMemberships,
    adminPayments,
    adminCheckIns,
    todayCheckInsCount,
    membershipsLoading,
    checkInsLoading,
    busyMembershipKey,
    trainerAssignments,
    assignmentsLoading,
    busyTrainerKey,
    overviewAnalytics,
    analyticsDateRange,
    setAnalyticsDateRange,
    analyticsLoading,
    lastAnalyticsSyncAt,
    refreshAnalytics,
    adminBackups,
    backupsLoading,
    busyBackupKey,
    routineReports,
    reportsLoading,
    openReportsCount,
    busyReportId,
    auditLogs,
    auditLogsLoading,
    busyBulkAction,
    pendingApprovalsSummary,
    aiTrendSummary,
    handleCreateBackup,
    handleDeleteBackupRecord,
    handleImportCsvRecords,
    handleAppointmentDecision,
    handleBulkAppointmentDecision,
    handleRescheduleAdminAppointment,
    handleApprove,
    handleReject,
    handleBulkRoutineDecision,
    handleResolveRoutineReport,
    handleBulkResolveReports,
    handleChangeRejectionInput,
    handleSavePackage,
    handleSeedAllPackages,
    handleAdminRenewMembership,
    handleAdminMembershipStatusChange,
    handleAdminCheckIn,
    handleAdminCheckOut,
    handleDeleteCheckIn,
    handleCreateAidatDue,
    handleCollectAidatPayment,
    handleSendDuesReminder,
    handleUpdateUserRole,
    handleAssignTrainer,
    handleRemoveTrainerAssignment,
    handleSendInactivityReminder,
  } = useAdminPanelData(user, adminDisplayName);

  return (
    <section className="py-10 sm:py-16 lg:py-20 flex-1">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {t('admin.eyebrow', { name: resolvedAdminName })}
              </span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('admin.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('admin.subtitle')}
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

        <div className="flex flex-nowrap md:flex-wrap items-center gap-2 overflow-x-auto border-b border-white/[0.08] pb-4 -mx-2 px-2 md:mx-0 md:px-0">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{t('admin.tabOverview')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'overview'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {overviewAnalytics.memberCounts.totalUsers}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('routines')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'routines'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" />
            <span>{t('admin.tabRoutines')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'routines'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {pendingQueue.length + openReportsCount}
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
            <Users className="w-3.5 h-3.5" />
            <span>{t('admin.tabAppointments')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'appointments'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {pendingAppointmentsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('memberships')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'memberships'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{t('admin.tabMemberships')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'memberships'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {adminMemberships.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qr-checkins')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'qr-checkins'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{t('admin.tabQr')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'qr-checkins'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {todayCheckInsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('classes')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'classes'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('admin.tabClasses')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('trainers')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'trainers'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>{t('admin.tabTrainers')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'trainers'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {trainerAssignments.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ai-stats')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'ai-stats'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{t('admin.tabAiStats')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'ai-stats'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {aiUsageStats.todayRequests}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('backup')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'backup'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <DatabaseBackup className="w-3.5 h-3.5" />
            <span>{t('admin.tabBackup')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'backup'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {adminBackups.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit-logs')}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'audit-logs'
                ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>{t('admin.tabAudit')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                activeTab === 'audit-logs'
                  ? 'bg-[#121416]/15 text-[#121416]'
                  : 'bg-white/[0.08] text-[#e2e8f0]'
              }`}
            >
              {auditLogs.length}
            </span>
          </button>
        </div>

        {activeTab === 'overview' ? (
          <AdminOverviewStatsTab
            analytics={overviewAnalytics}
            dateRange={analyticsDateRange}
            onDateRangeChange={setAnalyticsDateRange}
            loading={analyticsLoading}
            lastSyncAt={lastAnalyticsSyncAt}
            onRefreshAnalytics={refreshAnalytics}
            registeredUsers={registeredUsers}
            memberships={adminMemberships}
            payments={adminPayments}
            checkIns={adminCheckIns}
            adminName={resolvedAdminName}
            pendingApprovalsSummary={pendingApprovalsSummary}
            aiTrendSummary={aiTrendSummary}
            onNavigateTab={setActiveTab}
          />
        ) : activeTab === 'appointments' ? (
          <AppointmentsTab
            appointments={allAppointments}
            pendingCount={pendingAppointmentsCount}
            loading={appointmentsLoading}
            busyAppointmentPath={busyAppointmentPath}
            busyBulkAction={busyBulkAction}
            notificationBanner={appointmentNotificationBanner}
            onDecision={handleAppointmentDecision}
            onBulkDecision={handleBulkAppointmentDecision}
            onReschedule={handleRescheduleAdminAppointment}
          />
        ) : activeTab === 'memberships' ? (
          <MembershipAdminTab
            packages={adminPackages}
            memberships={adminMemberships}
            payments={adminPayments}
            registeredUsers={registeredUsers}
            todayDateStr={todayDateStr}
            loading={membershipsLoading}
            busyKey={busyMembershipKey}
            onSavePackage={handleSavePackage}
            onSeedAllPackages={handleSeedAllPackages}
            onAdminRenewMembership={handleAdminRenewMembership}
            onAdminStatusChange={handleAdminMembershipStatusChange}
            onCreateAidatDue={handleCreateAidatDue}
            onCollectAidatPayment={handleCollectAidatPayment}
            onSendDuesReminder={handleSendDuesReminder}
          />
        ) : activeTab === 'qr-checkins' ? (
          <QrCheckInAdminTab
            checkIns={adminCheckIns}
            memberships={adminMemberships}
            registeredUsers={registeredUsers}
            occupancy={occupancy}
            todayDateStr={todayDateStr}
            loading={checkInsLoading}
            busyKey={busyMembershipKey}
            onRecordCheckIn={handleAdminCheckIn}
            onRecordCheckOut={handleAdminCheckOut}
            onDeleteCheckIn={handleDeleteCheckIn}
            onSendInactivityReminder={handleSendInactivityReminder}
          />
        ) : activeTab === 'classes' ? (
          <GroupClassesAdminTab adminName={resolvedAdminName} />
        ) : activeTab === 'trainers' ? (
          <TrainerAdminTab
            registeredUsers={registeredUsers}
            assignments={trainerAssignments}
            loading={assignmentsLoading}
            busyKey={busyTrainerKey}
            onUpdateUserRole={handleUpdateUserRole}
            onAssignTrainer={handleAssignTrainer}
            onRemoveAssignment={handleRemoveTrainerAssignment}
          />
        ) : activeTab === 'ai-stats' ? (
          <AiUsageStatsTab
            logs={aiUsageLogs}
            userDisplayNames={userDisplayNames}
            loading={aiUsageLoading}
            todayDateStr={todayDateStr}
            stats={aiUsageStats}
          />
        ) : activeTab === 'backup' ? (
          <BackupAndReportsTab
            analytics={overviewAnalytics}
            registeredUsers={registeredUsers}
            memberships={adminMemberships}
            payments={adminPayments}
            checkIns={adminCheckIns}
            adminName={resolvedAdminName}
            backups={adminBackups}
            backupsLoading={backupsLoading}
            busyKey={busyBackupKey}
            onCreateBackup={handleCreateBackup}
            onDeleteBackupRecord={handleDeleteBackupRecord}
            onImportCsv={handleImportCsvRecords}
          />
        ) : activeTab === 'audit-logs' ? (
          <AdminAuditLogsTab logs={auditLogs} loading={auditLogsLoading} />
        ) : (
          <RoutinesModerationTab
            loading={loading}
            pendingQueue={pendingQueue}
            reviewedHistory={reviewedHistory}
            reports={routineReports}
            reportsLoading={reportsLoading}
            resolvedAdminName={resolvedAdminName}
            busyId={busyId}
            busyReportId={busyReportId}
            busyBulkAction={busyBulkAction}
            rejectionInputs={rejectionInputs}
            rejectionErrors={rejectionErrors}
            onChangeRejectionInput={handleChangeRejectionInput}
            onPreview={setPreviewRoutine}
            onApprove={handleApprove}
            onReject={handleReject}
            onBulkRoutineDecision={handleBulkRoutineDecision}
            onResolveReport={handleResolveRoutineReport}
            onBulkResolveReports={handleBulkResolveReports}
          />
        )}
      </div>

      {previewRoutine && (
        <RoutinePreviewModal
          routine={previewRoutine}
          busy={busyId === previewRoutine.id}
          rejectionReason={rejectionInputs[previewRoutine.id] ?? ''}
          rejectionError={rejectionErrors[previewRoutine.id]}
          onChangeRejectionReason={(val) =>
            handleChangeRejectionInput(previewRoutine.id, val)
          }
          onClose={() => setPreviewRoutine(null)}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </section>
  );
}
