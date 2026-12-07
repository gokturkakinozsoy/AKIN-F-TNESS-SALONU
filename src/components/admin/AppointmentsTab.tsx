import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Calendar,
  CalendarClock,
  Check,
  CheckSquare,
  Download,
  Mail,
  Phone,
  Search,
  Square,
  XCircle,
} from 'lucide-react';
import { ADMIN_GOAL_LABEL_MAP } from '../../data/equipment';
import { formatAdminTimestamp } from '../../hooks/useAdminPanelData';
import type { AdminAppointmentDoc, SupportedTimezone } from '../../types/fitness';
import { exportRowsToCsv } from '../../utils/csvExport';
import AppointmentCalendarPicker from '../appointments/AppointmentCalendarPicker';
import { getTurkeyDateStr } from '../../utils/membershipHelpers';

interface AppointmentsTabProps {
  appointments: AdminAppointmentDoc[];
  pendingCount: number;
  loading: boolean;
  busyAppointmentPath: string | null;
  busyBulkAction?: string | null;
  notificationBanner?: string;
  onDecision: (apt: AdminAppointmentDoc, status: 'yayında' | 'reddedildi') => void;
  onBulkDecision?: (
    appointments: AdminAppointmentDoc[],
    status: 'yayında' | 'reddedildi'
  ) => Promise<number>;
  onReschedule?: (
    apt: AdminAppointmentDoc,
    next: {
      appointmentDate: string;
      appointmentSlot: string;
      timezone: SupportedTimezone;
    }
  ) => Promise<boolean>;
}

type StatusFilter =
  | 'Tümü'
  | 'onay bekliyor'
  | 'yayında'
  | 'reddedildi'
  | 'iptal edildi';
type SourceFilter = 'Tümü' | 'member' | 'guest';

export default function AppointmentsTab({
  appointments,
  pendingCount,
  loading,
  busyAppointmentPath,
  busyBulkAction = null,
  notificationBanner,
  onDecision,
  onBulkDecision,
  onReschedule,
}: AppointmentsTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Tümü');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('Tümü');
  const [reschedulePath, setReschedulePath] = useState<string | null>(null);
  const [nextDate, setNextDate] = useState(getTurkeyDateStr());
  const [nextSlot, setNextSlot] = useState('18:00');
  const [nextTz, setNextTz] = useState<SupportedTimezone>('Europe/Istanbul');
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase(locale);
    return appointments.filter((apt) => {
      if (statusFilter !== 'Tümü' && apt.status !== statusFilter) {
        return false;
      }
      if (sourceFilter !== 'Tümü' && apt.sourceType !== sourceFilter) {
        return false;
      }
      if (q) {
        const hay = `${apt.fullName} ${apt.phone} ${apt.email || ''} ${apt.preferredTime}`.toLocaleLowerCase(
          locale
        );
        return hay.includes(q);
      }
      return true;
    });
  }, [appointments, searchQuery, statusFilter, sourceFilter, locale]);

  const filteredPendingAppointments = useMemo(
    () => filteredAppointments.filter((a) => a.status === 'onay bekliyor'),
    [filteredAppointments]
  );

  const selectedPendingAppointments = useMemo(
    () =>
      filteredPendingAppointments.filter((a) =>
        selectedPaths.includes(a.docPath)
      ),
    [filteredPendingAppointments, selectedPaths]
  );

  const toggleSelectPath = (path: string) => {
    setSelectedPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const toggleSelectAllPending = () => {
    const allPaths = filteredPendingAppointments.map((a) => a.docPath);
    const allSelected =
      allPaths.length > 0 && allPaths.every((p) => selectedPaths.includes(p));
    setSelectedPaths(allSelected ? [] : allPaths);
  };

  const handleBulkRun = async (status: 'yayında' | 'reddedildi') => {
    if (!onBulkDecision || selectedPendingAppointments.length === 0) return;
    const processed = await onBulkDecision(selectedPendingAppointments, status);
    if (processed > 0) {
      setSelectedPaths([]);
    }
  };

  const getAptStatusLabel = (status: AdminAppointmentDoc['status']) => {
    if (status === 'yayında') return t('admin.appointments.statusScheduled');
    if (status === 'reddedildi') return t('admin.appointments.statusRejected');
    if (status === 'iptal edildi')
      return t('admin.appointments.statusCancelled');
    return t('admin.appointments.statusPending');
  };

  const handleExportCsv = () => {
    const headers = t('admin.appointments.csvHeaders', {
      returnObjects: true,
    }) as string[];
    exportRowsToCsv(
      'akin-fitness-on-kayitlar.csv',
      headers,
      filteredAppointments.map((a) => [
        a.fullName,
        a.sourceType === 'member'
          ? t('admin.appointments.sourceMember')
          : t('admin.appointments.sourceGuest'),
        a.phone,
        a.email || '',
        t(`common.goals.${a.goal}`, {
          defaultValue: ADMIN_GOAL_LABEL_MAP[a.goal] || a.goal,
        }),
        t(`common.levels.${a.level}`, { defaultValue: a.level }),
        a.preferredTime,
        getAptStatusLabel(a.status),
        a.reviewedBy || '',
        formatAdminTimestamp(a.createdAt, locale, t('admin.backup.justNow')),
      ])
    );
  };

  const isBulkBusy = Boolean(busyBulkAction);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#e2e8f0] flex items-center gap-2.5">
            <span>{t('admin.appointments.title')}</span>
            <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold tabular-nums">
              {t('admin.appointments.pendingBadge', { count: pendingCount })}
            </span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-1">
            {t('admin.appointments.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredAppointments.length === 0}
          className="px-4 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-[#00ff66]" />
          <span>
            {t('admin.appointments.csvDownload', {
              count: filteredAppointments.length,
            })}
          </span>
        </button>
      </div>

      {notificationBanner && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs text-[#e2e8f0] flex items-center gap-2"
        >
          <Bell className="w-4 h-4 text-[#00ff66] shrink-0" />
          <span>{notificationBanner}</span>
        </div>
      )}

      {/* Filtre & Arama Çubuğu */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('admin.appointments.searchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label={t('admin.appointments.statusFilterAria')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
          >
            <option value="Tümü">{t('admin.appointments.allStatuses')}</option>
            <option value="onay bekliyor">
              {t('admin.appointments.statusPending')}
            </option>
            <option value="yayında">
              {t('admin.appointments.statusScheduled')}
            </option>
            <option value="reddedildi">
              {t('admin.appointments.statusRejected')}
            </option>
            <option value="iptal edildi">
              {t('admin.appointments.statusCancelled')}
            </option>
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label={t('admin.appointments.sourceFilterAria')}
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
          >
            <option value="Tümü">{t('admin.appointments.allSources')}</option>
            <option value="member">
              {t('admin.appointments.sourceMember')}
            </option>
            <option value="guest">{t('admin.appointments.sourceGuest')}</option>
          </select>
        </div>
      </div>

      {/* Toplu Randevu İşlemleri */}
      {onBulkDecision && filteredPendingAppointments.length > 0 && (
        <div className="bg-[#1a1d20] border border-white/[0.1] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAllPending}
              className="px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {filteredPendingAppointments.every((a) =>
                selectedPaths.includes(a.docPath)
              ) ? (
                <CheckSquare className="w-4 h-4 text-[#00ff66]" />
              ) : (
                <Square className="w-4 h-4 text-[#94a3b8]" />
              )}
              <span>
                {filteredPendingAppointments.every((a) =>
                  selectedPaths.includes(a.docPath)
                )
                  ? t('admin.appointments.clearSelection')
                  : t('admin.appointments.selectPending', {
                      count: filteredPendingAppointments.length,
                    })}
              </span>
            </button>

            <span className="text-xs text-[#94a3b8] tabular-nums">
              {t('admin.appointments.selectedCount', {
                count: selectedPendingAppointments.length,
              })}
            </span>
          </div>

          {selectedPendingAppointments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBulkBusy}
                onClick={() => void handleBulkRun('yayında')}
                className="px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {t('admin.appointments.approveSelected', {
                    count: selectedPendingAppointments.length,
                  })}
                </span>
              </button>
              <button
                type="button"
                disabled={isBulkBusy}
                onClick={() => void handleBulkRun('reddedildi')}
                className="px-3.5 py-2 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>
                  {t('admin.appointments.rejectSelected', {
                    count: selectedPendingAppointments.length,
                  })}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
          {t('admin.appointments.loading')}
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center space-y-2">
          <Calendar className="w-7 h-7 text-[#00ff66] mx-auto" />
          <p className="text-sm font-semibold text-[#e2e8f0]">
            {appointments.length === 0
              ? t('admin.appointments.emptyAll')
              : t('admin.appointments.emptyFiltered')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAppointments.map((apt) => {
            const isBusy = busyAppointmentPath === apt.docPath || isBulkBusy;
            const isRescheduling = reschedulePath === apt.docPath;
            const isPending = apt.status === 'onay bekliyor';
            const isSelected = selectedPaths.includes(apt.docPath);

            return (
              <article
                key={apt.docPath}
                className={`bg-[#1a1d20] border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected ? 'border-[#00ff66]/55' : 'border-white/[0.08]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {onBulkDecision && isPending && (
                        <button
                          type="button"
                          onClick={() => toggleSelectPath(apt.docPath)}
                          aria-label={t('admin.appointments.selectAptAria', {
                            name: apt.fullName,
                          })}
                          className="mt-1 p-1.5 rounded-lg bg-[#121416] border border-white/[0.12] hover:border-[#00ff66] cursor-pointer shrink-0"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#00ff66]" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-[#94a3b8]" />
                          )}
                        </button>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94a3b8] mb-1">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              apt.sourceType === 'member'
                                ? 'bg-[#00ff66]/10 text-[#00ff66] border border-[#00ff66]/30'
                                : 'bg-white/[0.06] text-[#cbd5e1]'
                            }`}
                          >
                            {apt.sourceType === 'member'
                              ? t('admin.appointments.sourceMember')
                              : t('admin.appointments.sourceGuest')}
                          </span>
                          <span className="tabular-nums">
                            {formatAdminTimestamp(
                              apt.createdAt,
                              locale,
                              t('admin.backup.justNow')
                            )}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#e2e8f0]">
                          {apt.fullName}
                        </h3>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 ${
                        apt.status === 'yayında'
                          ? 'bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/40'
                          : apt.status === 'reddedildi' ||
                            apt.status === 'iptal edildi'
                          ? 'bg-red-500/15 text-red-400 border border-red-500/35'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      {getAptStatusLabel(apt.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#cbd5e1] bg-[#121416] border border-white/[0.06] rounded-lg p-3">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
                      <span>{apt.phone}</span>
                    </span>
                    {apt.email && (
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
                        <span className="truncate">{apt.email}</span>
                      </span>
                    )}
                    <span className="text-[#94a3b8]">
                      {t('admin.appointments.goalLabel')}{' '}
                      <strong className="text-[#e2e8f0]">
                        {t(`common.goals.${apt.goal}`, {
                          defaultValue:
                            ADMIN_GOAL_LABEL_MAP[apt.goal] || apt.goal,
                        })}
                      </strong>
                    </span>
                    <span className="text-[#94a3b8]">
                      {t('admin.appointments.levelLabel')}{' '}
                      <strong className="text-[#e2e8f0]">
                        {t(`common.levels.${apt.level}`, {
                          defaultValue: apt.level,
                        })}
                      </strong>
                    </span>
                    <span className="sm:col-span-2 text-[#94a3b8]">
                      {t('admin.appointments.slotLabel')}{' '}
                      <strong className="text-[#e2e8f0]">
                        {apt.preferredTime}
                      </strong>
                      {apt.timezone && (
                        <span className="text-[#94a3b8] ml-1.5">
                          ({apt.timezone})
                        </span>
                      )}
                    </span>
                    {apt.rescheduledFrom && (
                      <span className="sm:col-span-2 text-sky-300 text-[11px]">
                        {t('admin.appointments.prevSlotPrefix', {
                          slot: apt.rescheduledFrom,
                        })}
                      </span>
                    )}
                    {apt.cancelReason && (
                      <span className="sm:col-span-2 text-red-300 text-[11px]">
                        {t('admin.appointments.cancelReasonPrefix', {
                          reason: apt.cancelReason,
                        })}
                      </span>
                    )}
                  </div>
                </div>

                {isRescheduling && onReschedule && (
                  <div className="p-3.5 rounded-xl bg-[#121416] border border-[#00ff66]/30 space-y-3">
                    <AppointmentCalendarPicker
                      slotType="tour"
                      compact
                      selectedDate={nextDate}
                      selectedTime={nextSlot}
                      timezone={nextTz}
                      onChangeDate={setNextDate}
                      onChangeTime={setNextSlot}
                      onChangeTimezone={setNextTz}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReschedulePath(null)}
                        className="px-3 py-1.5 text-xs text-[#94a3b8] cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          const ok = await onReschedule(apt, {
                            appointmentDate: nextDate,
                            appointmentSlot: nextSlot,
                            timezone: nextTz,
                          });
                          if (ok) setReschedulePath(null);
                        }}
                        className="px-4 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] cursor-pointer"
                      >
                        {t('admin.appointments.confirmRescheduleBtn')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                  {apt.reviewedBy ? (
                    <span className="text-[11px] text-[#94a3b8]">
                      {t('admin.appointments.processedBy')}{' '}
                      <strong className="text-[#e2e8f0]">{apt.reviewedBy}</strong>
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#94a3b8]">
                      {t('admin.appointments.awaitingReview')}
                    </span>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy || apt.status === 'yayında'}
                      onClick={() => onDecision(apt, 'yayında')}
                      className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('admin.appointments.approveBtn')}</span>
                    </button>

                    {onReschedule && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          if (isRescheduling) {
                            setReschedulePath(null);
                          } else {
                            setReschedulePath(apt.docPath);
                            setNextDate(apt.appointmentDate || getTurkeyDateStr());
                            setNextSlot(apt.appointmentSlot || '18:00');
                            setNextTz(
                              (apt.timezone as SupportedTimezone) ||
                                'Europe/Istanbul'
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#121416] text-sky-300 border border-sky-500/35 text-xs font-semibold hover:bg-sky-500/15 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>{t('admin.appointments.rescheduleBtn')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy || apt.status === 'reddedildi'}
                      onClick={() => onDecision(apt, 'reddedildi')}
                      className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{t('admin.appointments.rejectBtn')}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
