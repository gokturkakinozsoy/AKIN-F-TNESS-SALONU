import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, History, Search, ShieldCheck } from 'lucide-react';
import type {
  AdminAuditActionType,
  AdminAuditLogDoc,
  AdminAuditTargetType,
} from '../../types/fitness';
import {
  formatAdminTimestamp,
  getTurkeyDateKey,
} from '../../hooks/useAdminPanelData';
import { exportRowsToCsv } from '../../utils/csvExport';

interface AdminAuditLogsTabProps {
  logs: AdminAuditLogDoc[];
  loading: boolean;
}

const AUDIT_ACTION_KEYS: AdminAuditActionType[] = [
  'routine_approve',
  'routine_reject',
  'bulk_routine_approve',
  'bulk_routine_reject',
  'report_resolve',
  'report_unpublish',
  'bulk_report_resolve',
  'appointment_approve',
  'appointment_reject',
  'appointment_reschedule',
  'bulk_appointment_decision',
  'role_update',
  'trainer_assign',
  'membership_update',
  'package_update',
  'backup_create',
  'csv_import',
];

const AUDIT_TARGET_KEYS: AdminAuditTargetType[] = [
  'routine',
  'report',
  'appointment',
  'user',
  'membership',
  'package',
  'groupClass',
  'backup',
];

export default function AdminAuditLogsTab({
  logs,
  loading,
}: AdminAuditLogsTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'Tümü' | AdminAuditActionType>(
    'Tümü'
  );
  const [targetFilter, setTargetFilter] = useState<'Tümü' | AdminAuditTargetType>(
    'Tümü'
  );

  const todayKey = useMemo(() => getTurkeyDateKey(), []);

  const getActionLabel = (actionType: AdminAuditActionType) =>
    t(`admin.audit.actions.${actionType}`, { defaultValue: actionType });

  const getTargetLabel = (targetType: AdminAuditTargetType) =>
    t(`admin.audit.targets.${targetType}`, { defaultValue: targetType });

  const stats = useMemo(() => {
    const actors = new Set<string>();
    let todayCount = 0;
    for (const item of logs) {
      if (item.actorName) actors.add(item.actorName);
      if (item.createdAt?.seconds) {
        const d = new Date(item.createdAt.seconds * 1000);
        try {
          const itemDay = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Europe/Istanbul',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(d);
          if (itemDay === todayKey) todayCount += 1;
        } catch {
          // ignore date conversion fallback
        }
      }
    }
    return {
      total: logs.length,
      todayCount,
      uniqueActors: actors.size,
    };
  }, [logs, todayKey]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase(locale);
    return logs.filter((log) => {
      if (actionFilter !== 'Tümü' && log.actionType !== actionFilter) {
        return false;
      }
      if (targetFilter !== 'Tümü' && log.targetType !== targetFilter) {
        return false;
      }
      if (q) {
        const hay = `${log.actorName} ${log.targetTitle} ${log.summary} ${getActionLabel(
          log.actionType
        )}`.toLocaleLowerCase(locale);
        return hay.includes(q);
      }
      return true;
    });
  }, [logs, searchQuery, actionFilter, targetFilter, locale, t]);

  const handleExportCsv = () => {
    const csvHeaders = t('admin.audit.csvHeaders', {
      returnObjects: true,
    }) as string[];
    exportRowsToCsv(
      'akin-fitness-denetim-kayitlari.csv',
      csvHeaders,
      filteredLogs.map((l) => [
        formatAdminTimestamp(l.createdAt, locale, t('admin.backup.justNow')),
        l.actorName,
        getActionLabel(l.actionType),
        getTargetLabel(l.targetType),
        l.targetTitle,
        l.itemCount ?? 1,
        l.summary,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#e2e8f0] flex items-center gap-2">
            <History className="w-5 h-5 text-[#00ff66]" />
            <span>{t('admin.audit.title')}</span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-1">
            {t('admin.audit.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredLogs.length === 0}
          className="px-4 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-[#00ff66]" />
          <span>
            {t('admin.audit.csvDownload', { count: filteredLogs.length })}
          </span>
        </button>
      </div>

      {/* Özet Sayılar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">{t('admin.audit.totalLogs')}</p>
          <p className="text-2xl font-bold text-[#e2e8f0] mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">{t('admin.audit.todayOps')}</p>
          <p className="text-2xl font-bold text-[#00ff66] mt-1 tabular-nums">
            {stats.todayCount}
          </p>
        </div>
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#94a3b8]">
            {t('admin.audit.uniqueActors')}
          </p>
          <p className="text-2xl font-bold text-[#e2e8f0] mt-1 tabular-nums">
            {stats.uniqueActors}
          </p>
        </div>
      </div>

      {/* Arama ve Filtre Çubuğu */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('admin.audit.searchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label={t('admin.audit.actionFilterAria')}
            value={actionFilter}
            onChange={(e) =>
              setActionFilter(e.target.value as 'Tümü' | AdminAuditActionType)
            }
            className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
          >
            <option value="Tümü">{t('admin.audit.allActionsOpt')}</option>
            {AUDIT_ACTION_KEYS.map((key) => (
              <option key={key} value={key}>
                {getActionLabel(key)}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label={t('admin.audit.targetFilterAria')}
            value={targetFilter}
            onChange={(e) =>
              setTargetFilter(e.target.value as 'Tümü' | AdminAuditTargetType)
            }
            className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
          >
            <option value="Tümü">{t('admin.audit.allTargetsOpt')}</option>
            {AUDIT_TARGET_KEYS.map((key) => (
              <option key={key} value={key}>
                {getTargetLabel(key)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
          {t('admin.audit.loading')}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center space-y-2">
          <ShieldCheck className="w-7 h-7 text-[#00ff66] mx-auto" />
          <p className="text-sm font-semibold text-[#e2e8f0]">
            {logs.length === 0
              ? t('admin.audit.emptyAll')
              : t('admin.audit.emptyFiltered')}
          </p>
        </div>
      ) : (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead>
                <tr className="text-[#94a3b8] border-b border-white/[0.08] bg-[#121416]/50">
                  <th className="py-3 px-4 font-medium">
                    {t('admin.audit.colDateTime')}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t('admin.audit.colAdmin')}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t('admin.audit.colAction')}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t('admin.audit.colTarget')}
                  </th>
                  <th className="py-3 px-4 font-medium">
                    {t('admin.audit.colDetails')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4 text-[#94a3b8] tabular-nums whitespace-nowrap">
                      {formatAdminTimestamp(
                        log.createdAt,
                        locale,
                        t('admin.backup.justNow')
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#e2e8f0] font-semibold whitespace-nowrap">
                      {log.actorName}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-[#00ff66] font-semibold">
                        {getActionLabel(log.actionType)}
                      </span>
                      {typeof log.itemCount === 'number' &&
                        log.itemCount > 1 && (
                          <span className="ml-1.5 text-[#94a3b8] tabular-nums">
                            {t('admin.audit.itemsCount', {
                              count: log.itemCount,
                            })}
                          </span>
                        )}
                    </td>
                    <td className="py-3.5 px-4 text-[#cbd5e1]">
                      <span className="text-[#94a3b8]">
                        {getTargetLabel(log.targetType)}:
                      </span>{' '}
                      <span className="font-medium text-[#e2e8f0]">
                        {log.targetTitle}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#cbd5e1] leading-relaxed">
                      {log.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
