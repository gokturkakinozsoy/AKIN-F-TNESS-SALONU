import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  Dumbbell,
  Trash2,
} from 'lucide-react';
import type {
  AppNotificationDoc,
  NotificationActionView,
  NotificationType,
  PushNotificationPreferences,
} from '../types/fitness';
import type { BrowserPushPermission } from '../utils/webPushNotifications';
import { notifyToast } from '../utils/toast';

export interface NotificationBellPushControls {
  isSupported: boolean;
  permission: BrowserPushPermission;
  preferences: PushNotificationPreferences;
  isPushActive: boolean;
  subscribing: boolean;
  enablePushNotifications: () => Promise<{
    ok: boolean;
    permission: BrowserPushPermission;
  }>;
  disablePushNotifications: () => Promise<void>;
  updatePreferences: (patch: Partial<PushNotificationPreferences>) => Promise<void>;
}

interface NotificationBellProps {
  notifications: AppNotificationDoc[];
  unreadCount: number;
  loading: boolean;
  busyId: string | null;
  onMarkAsRead: (notificationId: string) => Promise<void>;
  onMarkAllAsRead: () => Promise<void>;
  onDelete: (notificationId: string) => Promise<void>;
  onNavigateView: (view: NotificationActionView) => void;
  pushData?: NotificationBellPushControls;
}

type FilterGroup = 'ALL' | 'WORKOUT' | 'MEMBERSHIP' | 'COACHING';

const TYPE_META: Record<
  NotificationType,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
  }
> = {
  workout_reminder: {
    label: 'Antrenman Hatırlatması',
    icon: Dumbbell,
    accentClass: 'text-[#00ff66]',
  },
  membership_expiry: {
    label: 'Üyelik Bildirimi',
    icon: CreditCard,
    accentClass: 'text-amber-300',
  },
  new_program: {
    label: 'Yeni Program',
    icon: Dumbbell,
    accentClass: 'text-cyan-300',
  },
  program_approved: {
    label: 'Program Onayı',
    icon: CheckCircle2,
    accentClass: 'text-[#00ff66]',
  },
  appointment_status: {
    label: 'Randevu Güncellemesi',
    icon: Calendar,
    accentClass: 'text-cyan-300',
  },
  inactivity_reminder: {
    label: 'Devamlılık Hatırlatması',
    icon: Clock,
    accentClass: 'text-amber-300',
  },
  dues_reminder: {
    label: 'Aidat Hatırlatması',
    icon: CreditCard,
    accentClass: 'text-amber-300',
  },
  class_booking: {
    label: 'Grup Dersi',
    icon: Calendar,
    accentClass: 'text-[#00ff66]',
  },
};

function formatNotificationTime(ts?: { seconds?: number }): string {
  if (!ts?.seconds) return 'Şimdi';
  try {
    return new Date(ts.seconds * 1000).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function NotificationBell({
  notifications,
  unreadCount,
  loading,
  busyId,
  onMarkAsRead,
  onMarkAllAsRead,
  onDelete,
  onNavigateView,
  pushData,
}: NotificationBellProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [filterGroup, setFilterGroup] = useState<FilterGroup>('ALL');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filteredNotifications = useMemo(() => {
    if (filterGroup === 'ALL') return notifications;
    if (filterGroup === 'WORKOUT') {
      return notifications.filter(
        (n) =>
          n.type === 'workout_reminder' ||
          n.type === 'inactivity_reminder' ||
          n.type === 'class_booking'
      );
    }
    if (filterGroup === 'MEMBERSHIP') {
      return notifications.filter(
        (n) => n.type === 'membership_expiry' || n.type === 'dues_reminder'
      );
    }
    return notifications.filter(
      (n) =>
        n.type === 'new_program' ||
        n.type === 'program_approved' ||
        n.type === 'appointment_status'
    );
  }, [notifications, filterGroup]);

  const handleOpenItem = async (item: AppNotificationDoc) => {
    if (!item.isRead) {
      await onMarkAsRead(item.id);
    }
    if (item.actionView) {
      setIsOpen(false);
      onNavigateView(item.actionView);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={t('notifications.ariaLabel', { count: unreadCount })}
        aria-expanded={isOpen}
        className={`relative p-2.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
          isOpen
            ? 'bg-[#1a1d20] border-[#00ff66]/50 text-[#00ff66]'
            : 'bg-[#1a1d20]/80 border-white/10 text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66]'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00ff66] text-[#121416] text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[72px] sm:top-auto sm:mt-2 sm:w-[400px] bg-[#1a1d20] border border-white/15 rounded-xl shadow-2xl z-50 overflow-hidden">
          {/* Başlık */}
          <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#e2e8f0]">
                {t('notifications.title')}
              </h2>
              <p className="text-[11px] text-[#94a3b8] tabular-nums">
                {unreadCount > 0
                  ? t('notifications.unreadCount', { count: unreadCount })
                  : t('notifications.allRead')}
              </p>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busyId === 'all'}
                onClick={() => void onMarkAllAsRead()}
                className="px-2.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[11px] font-semibold text-[#00ff66] hover:border-[#00ff66]/50 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{t('notifications.markAllRead')}</span>
              </button>
            )}
          </div>

          {/* Filtre Sekmeleri */}
          <div className="px-3 py-2 border-b border-white/[0.06] flex items-center gap-1 overflow-x-auto bg-[#121416]/50">
            {(
              [
                { id: 'ALL', label: t('notifications.filterAll') },
                { id: 'WORKOUT', label: t('notifications.filterWorkout') },
                { id: 'COACHING', label: t('notifications.filterCoaching') },
                { id: 'MEMBERSHIP', label: t('notifications.filterMembership') },
              ] as Array<{ id: FilterGroup; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterGroup(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterGroup === tab.id
                    ? 'bg-[#00ff66] text-[#121416]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tarayıcı Push Bildirimi (1 Saat Kala & Randevu Onayı) */}
          {pushData && pushData.isSupported && (
            <div className="px-4 py-2.5 border-b border-white/[0.06] bg-[#121416]/75 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#e2e8f0] flex items-center gap-1.5">
                    {pushData.isPushActive ? (
                      <BellRing className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                    )}
                    <span className="truncate">{t('notifications.pushTitle')}</span>
                  </p>
                  <p className="text-[10px] text-[#94a3b8] leading-snug">
                    {pushData.permission === 'denied'
                      ? t('notifications.pushBlockedHint')
                      : pushData.isPushActive
                      ? t('notifications.pushActiveHint')
                      : t('notifications.pushInactiveHint')}
                  </p>
                </div>

                {pushData.permission !== 'denied' && (
                  <button
                    type="button"
                    disabled={pushData.subscribing}
                    onClick={async () => {
                      if (pushData.isPushActive) {
                        await pushData.disablePushNotifications();
                        notifyToast.info(t('notifications.pushDisabledToast'));
                      } else {
                        const res = await pushData.enablePushNotifications();
                        if (res.ok) {
                          notifyToast.success(t('notifications.pushEnabledToast'));
                        } else if (res.permission === 'denied') {
                          notifyToast.error(t('notifications.pushDeniedToast'));
                        }
                      }
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      pushData.isPushActive
                        ? 'bg-[#00ff66]/15 border-[#00ff66]/40 text-[#00ff66] hover:bg-[#00ff66]/25'
                        : 'bg-[#00ff66] border-[#00ff66] text-[#121416] hover:bg-[#10b981]'
                    }`}
                  >
                    {pushData.subscribing
                      ? t('common.saving')
                      : pushData.isPushActive
                      ? t('notifications.pushDisableBtn')
                      : t('notifications.pushEnableBtn')}
                  </button>
                )}
              </div>

              {pushData.isPushActive && (
                <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-[#cbd5e1]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pushData.preferences.approvedAppointments}
                      onChange={(e) =>
                        void pushData.updatePreferences({
                          approvedAppointments: e.target.checked,
                        })
                      }
                      className="accent-[#00ff66] rounded"
                    />
                    <span>{t('notifications.pushPrefAppointments')}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pushData.preferences.upcomingClasses}
                      onChange={(e) =>
                        void pushData.updatePreferences({
                          upcomingClasses: e.target.checked,
                        })
                      }
                      className="accent-[#00ff66] rounded"
                    />
                    <span>{t('notifications.pushPrefClasses')}</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Liste */}
          <div className="max-h-[410px] overflow-y-auto divide-y divide-white/[0.06]">
            {loading ? (
              <p className="p-6 text-center text-xs text-[#94a3b8]">
                {t('notifications.loading')}
              </p>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Bell className="w-6 h-6 text-[#94a3b8] mx-auto opacity-60" />
                <p className="text-xs font-medium text-[#e2e8f0]">
                  {t('notifications.emptyTitle')}
                </p>
                <p className="text-[11px] text-[#94a3b8]">
                  {t('notifications.emptyDesc')}
                </p>
              </div>
            ) : (
              filteredNotifications.map((item) => {
                const meta =
                  TYPE_META[item.type] || TYPE_META.workout_reminder;
                const IconComp = meta.icon;
                const isBusy = busyId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`p-3.5 transition-colors ${
                      item.isRead ? 'bg-transparent' : 'bg-[#00ff66]/[0.04]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#121416] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <IconComp className={`w-4 h-4 ${meta.accentClass}`} />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
                          <span className={`font-semibold truncate ${meta.accentClass}`}>
                            {meta.label}
                          </span>
                          <span className="tabular-nums whitespace-nowrap shrink-0">
                            {formatNotificationTime(item.createdAt)}
                          </span>
                        </div>

                        <p className="text-xs font-bold text-[#e2e8f0] leading-snug">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#cbd5e1]/85 leading-relaxed">
                          {item.message}
                        </p>

                        <div className="pt-1.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {item.actionView && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleOpenItem(item)}
                                className="text-[11px] font-semibold text-[#00ff66] hover:underline cursor-pointer"
                              >
                                {t('notifications.viewAction')}
                              </button>
                            )}
                            {!item.isRead && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void onMarkAsRead(item.id)}
                                className="text-[11px] font-medium text-[#94a3b8] hover:text-[#e2e8f0] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>{t('notifications.markRead')}</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void onDelete(item.id)}
                            aria-label={t('notifications.deleteAria')}
                            className="p-1 rounded text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
