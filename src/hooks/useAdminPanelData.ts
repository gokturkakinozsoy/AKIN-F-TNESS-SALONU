import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import type { MembershipStatus } from '../types/fitness';
import { useAdminAnalyticsAndOps } from './admin/useAdminAnalyticsAndOps';
import { useAdminAppointments } from './admin/useAdminAppointments';
import { useAdminMembershipsAndQr } from './admin/useAdminMembershipsAndQr';
import { useAdminRoutinesAndReports } from './admin/useAdminRoutinesAndReports';
import { useAdminUsersAndTrainers } from './admin/useAdminUsersAndTrainers';

export function formatAdminTimestamp(
  ts?: { seconds?: number },
  locale = 'tr-TR',
  justNowLabel = 'Az önce'
): string {
  if (!ts?.seconds) return justNowLabel;
  try {
    return new Date(ts.seconds * 1000).toLocaleString(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function getTurkeyDateKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export type AdminTabType =
  | 'overview'
  | 'routines'
  | 'appointments'
  | 'memberships'
  | 'qr-checkins'
  | 'classes'
  | 'trainers'
  | 'ai-stats'
  | 'backup'
  | 'audit-logs';

export interface AdminUserOption {
  userId: string;
  displayName: string;
  rol: 'kullanici' | 'antrenor' | 'yonetici';
  goal?: string;
  level?: string;
  createdAtSeconds?: number;
  updatedAtSeconds?: number;
}

export interface QrScanOutcome {
  ok: boolean;
  memberName: string;
  userId: string;
  membershipStatus: MembershipStatus | 'yok';
  checkInDate: string;
  checkInTime: string;
  message: string;
}

export function useAdminPanelData(user: User, adminDisplayName?: string) {
  const [activeTab, setActiveTab] = useState<AdminTabType>('overview');
  const todayDateStr = useMemo(() => getTurkeyDateKey(), []);

  const resolvedAdminName = (
    adminDisplayName ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'Yönetici'
  ).slice(0, 100);

  const usersAndTrainers = useAdminUsersAndTrainers(user, resolvedAdminName);
  const routinesAndReports = useAdminRoutinesAndReports(
    user,
    resolvedAdminName
  );
  const appointments = useAdminAppointments(user, resolvedAdminName);
  const membershipsAndQr = useAdminMembershipsAndQr(
    user,
    resolvedAdminName,
    usersAndTrainers.userDisplayNames,
    todayDateStr
  );
  const analyticsAndOps = useAdminAnalyticsAndOps({
    user,
    resolvedAdminName,
    todayDateStr,
    registeredUsers: usersAndTrainers.registeredUsers,
    adminMemberships: membershipsAndQr.adminMemberships,
    adminPayments: membershipsAndQr.adminPayments,
    adminCheckIns: membershipsAndQr.adminCheckIns,
    routines: routinesAndReports.routines,
    loadingRoutines: routinesAndReports.loading,
    membershipsLoading: membershipsAndQr.membershipsLoading,
    checkInsLoading: membershipsAndQr.checkInsLoading,
  });

  const pendingApprovalsSummary = useMemo(
    () => ({
      pendingRoutines: routinesAndReports.pendingQueue.length,
      pendingAppointments: appointments.pendingAppointmentsCount,
      openReports: routinesAndReports.openReportsCount,
      totalPending:
        routinesAndReports.pendingQueue.length +
        appointments.pendingAppointmentsCount +
        routinesAndReports.openReportsCount,
    }),
    [
      routinesAndReports.pendingQueue.length,
      appointments.pendingAppointmentsCount,
      routinesAndReports.openReportsCount,
    ]
  );

  const busyBulkAction =
    routinesAndReports.busyBulkRoutinesAction ||
    appointments.busyBulkAppointmentsAction;

  return {
    activeTab,
    setActiveTab,
    todayDateStr,
    resolvedAdminName,
    pendingApprovalsSummary,
    busyBulkAction,
    ...routinesAndReports,
    ...appointments,
    ...membershipsAndQr,
    ...usersAndTrainers,
    ...analyticsAndOps,
  };
}
