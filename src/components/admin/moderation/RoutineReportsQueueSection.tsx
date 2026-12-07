import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Flag,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatAdminTimestamp } from '../../../hooks/useAdminPanelData';
import type {
  RoutineReportDoc,
  RoutineReportStatus,
} from '../../../types/fitness';

export type ReportStatusFilter = 'Tümü' | RoutineReportStatus;

interface RoutineReportsQueueSectionProps {
  reportsLoading: boolean;
  totalReportsCount: number;
  openReportsCount: number;
  filteredReports: RoutineReportDoc[];
  reportFilter: ReportStatusFilter;
  onChangeReportFilter: (next: ReportStatusFilter) => void;
  resolvedAdminName: string;
  busyReportId: string | null;
  isBulkBusy: boolean;
  onResolveReport?: (
    report: RoutineReportDoc,
    action: 'keep' | 'unpublish' | 'dismiss',
    reviewNote?: string
  ) => Promise<void>;
  onBulkResolveReports?: (
    reports: RoutineReportDoc[],
    action: 'keep' | 'dismiss',
    reviewNote?: string
  ) => Promise<number>;
  onBulkStatusMessage: (feedback: string, error: string) => void;
}

export default function RoutineReportsQueueSection({
  reportsLoading,
  totalReportsCount,
  openReportsCount,
  filteredReports,
  reportFilter,
  onChangeReportFilter,
  resolvedAdminName,
  busyReportId,
  isBulkBusy,
  onResolveReport,
  onBulkResolveReports,
  onBulkStatusMessage,
}: RoutineReportsQueueSectionProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});

  const selectedOpenReports = useMemo(
    () =>
      filteredReports.filter(
        (r) => r.status === 'inceleniyor' && selectedReportIds.includes(r.id)
      ),
    [filteredReports, selectedReportIds]
  );

  const toggleSelectReport = (reportId: string) => {
    setSelectedReportIds((prev) =>
      prev.includes(reportId)
        ? prev.filter((id) => id !== reportId)
        : [...prev, reportId]
    );
  };

  const handleBulkReportsRun = async (action: 'keep' | 'dismiss') => {
    if (!onBulkResolveReports || selectedOpenReports.length === 0) return;
    onBulkStatusMessage('', '');
    const count = await onBulkResolveReports(selectedOpenReports, action);
    if (count > 0) {
      setSelectedReportIds([]);
      onBulkStatusMessage(
        t('admin.routinesMod.bulkReportsDone', {
          count,
          action:
            action === 'keep'
              ? t('admin.routinesMod.reportActionKept')
              : t('admin.routinesMod.reportActionDismissed'),
        }),
        ''
      );
    }
  };

  return (
    <div className="pt-8 border-t border-white/[0.08] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
            <Flag className="w-4 h-4 text-red-400" />
            <span>{t('admin.routinesMod.reportsTitle')}</span>
            <span className="text-xs text-[#94a3b8] font-normal tabular-nums">
              {t('admin.routinesMod.openReportsInline', {
                count: openReportsCount,
              })}
            </span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            {t('admin.routinesMod.reportsDesc')}
          </p>
        </div>

        <select
          aria-label={t('admin.routinesMod.reportFilterAria')}
          value={reportFilter}
          onChange={(e) => {
            onChangeReportFilter(e.target.value as ReportStatusFilter);
            setSelectedReportIds([]);
          }}
          className="px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer self-start sm:self-auto"
        >
          <option value="inceleniyor">
            {t('admin.routinesMod.reportFilterOpen', { count: openReportsCount })}
          </option>
          <option value="çözüldü">
            {t('admin.routinesMod.reportFilterResolved')}
          </option>
          <option value="reddedildi">
            {t('admin.routinesMod.reportFilterDismissed')}
          </option>
          <option value="Tümü">
            {t('admin.routinesMod.reportFilterAll', {
              count: totalReportsCount,
            })}
          </option>
        </select>
      </div>

      {onBulkResolveReports && selectedOpenReports.length > 0 && (
        <div className="bg-[#1a1d20] border border-amber-500/30 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#e2e8f0] font-semibold tabular-nums">
            {t('admin.routinesMod.selectedReportsCount', {
              count: selectedOpenReports.length,
            })}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBulkBusy}
              onClick={() => void handleBulkReportsRun('keep')}
              className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] cursor-pointer disabled:opacity-50"
            >
              {t('admin.routinesMod.keepSelectedBtn', {
                count: selectedOpenReports.length,
              })}
            </button>
            <button
              type="button"
              disabled={isBulkBusy}
              onClick={() => void handleBulkReportsRun('dismiss')}
              className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.15] text-xs font-semibold text-[#cbd5e1] hover:border-white/30 cursor-pointer disabled:opacity-50"
            >
              {t('admin.routinesMod.dismissSelectedBtn')}
            </button>
          </div>
        </div>
      )}

      {reportsLoading ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 text-center text-xs text-[#94a3b8]">
          {t('admin.routinesMod.loadingReports')}
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 text-center text-xs text-[#94a3b8]">
          {t('admin.routinesMod.emptyReports')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredReports.map((report) => {
            const isOpen = report.status === 'inceleniyor';
            const isReportBusy = busyReportId === report.id || isBulkBusy;
            const isSelected = selectedReportIds.includes(report.id);

            return (
              <article
                key={report.id}
                className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {isOpen && onBulkResolveReports && (
                      <button
                        type="button"
                        onClick={() => toggleSelectReport(report.id)}
                        aria-label={t('admin.routinesMod.selectReportAria', {
                          title: report.routineTitle,
                        })}
                        className="mt-0.5 p-1.5 rounded-lg bg-[#121416] border border-white/[0.12] hover:border-[#00ff66] cursor-pointer shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#00ff66]" />
                        ) : (
                          <Square className="w-4 h-4 text-[#94a3b8]" />
                        )}
                      </button>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                        <span className="text-red-300 font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>
                            {t(`explore.reportReasons.${report.reason}`, {
                              defaultValue: report.reason,
                            })}
                          </span>
                        </span>
                        <span>·</span>
                        <span>
                          {t('admin.routinesMod.reporterPrefix', {
                            name: report.reporterName,
                          })}
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {formatAdminTimestamp(
                            report.createdAt,
                            locale,
                            t('admin.backup.justNow')
                          )}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#e2e8f0] mt-1">
                        {report.routineTitle}
                      </h3>
                      <p className="text-xs text-[#94a3b8]">
                        {t('admin.routinesMod.programOwnerPrefix', {
                          name: report.routineAuthorName,
                        })}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 self-start ${
                      report.status === 'inceleniyor'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                        : report.resolution === 'yayından_kaldırıldı'
                        ? 'bg-red-500/15 text-red-300 border border-red-500/35'
                        : 'bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/35'
                    }`}
                  >
                    {report.status === 'inceleniyor'
                      ? t('admin.routinesMod.reportStatusInvestigating')
                      : report.resolution === 'yayından_kaldırıldı'
                      ? t('admin.routinesMod.reportStatusUnpublished')
                      : report.resolution === 'yayında_kaldı'
                      ? t('admin.routinesMod.reportStatusKept')
                      : t('admin.routinesMod.reportStatusDismissed')}
                  </span>
                </div>

                {report.details && (
                  <p className="text-xs text-[#cbd5e1] bg-[#121416] border border-white/[0.06] rounded-lg p-3 leading-relaxed">
                    {report.details}
                  </p>
                )}

                {isOpen && onResolveReport ? (
                  <div className="pt-2 border-t border-white/[0.06] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={reportNotes[report.id] || ''}
                      onChange={(e) =>
                        setReportNotes((prev) => ({
                          ...prev,
                          [report.id]: e.target.value,
                        }))
                      }
                      placeholder={t('admin.routinesMod.reportNotePlaceholder')}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
                    />
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isReportBusy}
                        onClick={() =>
                          void onResolveReport(
                            report,
                            'keep',
                            reportNotes[report.id]
                          )
                        }
                        className="px-3 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {t('admin.routinesMod.keepPublishedBtn')}
                      </button>
                      <button
                        type="button"
                        disabled={isReportBusy}
                        onClick={() =>
                          void onResolveReport(
                            report,
                            'dismiss',
                            reportNotes[report.id]
                          )
                        }
                        className="px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.15] text-xs font-semibold text-[#cbd5e1] hover:border-white/30 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {t('admin.routinesMod.dismissReportBtn')}
                      </button>
                      <button
                        type="button"
                        disabled={isReportBusy}
                        onClick={() =>
                          void onResolveReport(
                            report,
                            'unpublish',
                            reportNotes[report.id]
                          )
                        }
                        className="px-3 py-2 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{t('admin.routinesMod.unpublishBtn')}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
                    <span>
                      {t('admin.routinesMod.decidedByPrefix')}{' '}
                      <strong className="text-[#e2e8f0]">
                        {report.reviewedBy || resolvedAdminName}
                      </strong>
                      {report.reviewNote
                        ? t('admin.routinesMod.noteInlinePrefix', {
                            note: report.reviewNote,
                          })
                        : ''}
                    </span>
                    <span className="tabular-nums">
                      {formatAdminTimestamp(
                        report.reviewedAt || report.createdAt,
                        locale,
                        t('admin.backup.justNow')
                      )}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
