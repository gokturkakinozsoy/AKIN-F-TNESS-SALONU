import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Download, Search } from 'lucide-react';
import type { SharedRoutineDoc } from '../../MyWorkoutsPage';
import { formatAdminTimestamp } from '../../hooks/useAdminPanelData';
import type { RoutineCategory, RoutineReportDoc } from '../../types/fitness';
import { exportRowsToCsv } from '../../utils/csvExport';
import PendingRoutinesQueueSection from './moderation/PendingRoutinesQueueSection';
import RoutineReportsQueueSection, {
  type ReportStatusFilter,
} from './moderation/RoutineReportsQueueSection';
import ReviewedRoutinesHistorySection from './moderation/ReviewedRoutinesHistorySection';

interface RoutinesModerationTabProps {
  loading: boolean;
  pendingQueue: SharedRoutineDoc[];
  reviewedHistory: SharedRoutineDoc[];
  reports?: RoutineReportDoc[];
  reportsLoading?: boolean;
  resolvedAdminName: string;
  busyId: string | null;
  busyReportId?: string | null;
  busyBulkAction?: string | null;
  rejectionInputs: Record<string, string>;
  rejectionErrors: Record<string, string>;
  onChangeRejectionInput: (routineId: string, value: string) => void;
  onPreview: (routine: SharedRoutineDoc) => void;
  onApprove: (routine: SharedRoutineDoc) => void;
  onReject: (routine: SharedRoutineDoc) => void;
  onBulkRoutineDecision?: (
    routines: SharedRoutineDoc[],
    decision: 'yayında' | 'reddedildi',
    sharedRejectionReason?: string
  ) => Promise<number>;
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
}

type CategoryFilter = 'Tümü' | RoutineCategory;
type HistoryStatusFilter = 'Tümü' | 'yayında' | 'reddedildi';

export default function RoutinesModerationTab({
  loading,
  pendingQueue,
  reviewedHistory,
  reports = [],
  reportsLoading = false,
  resolvedAdminName,
  busyId,
  busyReportId = null,
  busyBulkAction = null,
  rejectionInputs,
  rejectionErrors,
  onChangeRejectionInput,
  onPreview,
  onApprove,
  onReject,
  onBulkRoutineDecision,
  onResolveReport,
  onBulkResolveReports,
}: RoutinesModerationTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('Tümü');
  const [historyStatusFilter, setHistoryStatusFilter] =
    useState<HistoryStatusFilter>('Tümü');
  const [bulkFeedback, setBulkFeedback] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [reportFilter, setReportFilter] =
    useState<ReportStatusFilter>('inceleniyor');

  const matchesSearchAndCategory = (item: SharedRoutineDoc) => {
    if (categoryFilter !== 'Tümü' && item.category !== categoryFilter) {
      return false;
    }
    const q = searchQuery.trim().toLocaleLowerCase(locale);
    if (q) {
      const hay = `${item.title} ${item.authorName} ${item.category} ${(item.equipments || []).join(' ')}`.toLocaleLowerCase(
        locale
      );
      return hay.includes(q);
    }
    return true;
  };

  const filteredPending = useMemo(
    () => pendingQueue.filter(matchesSearchAndCategory),
    [pendingQueue, searchQuery, categoryFilter, locale]
  );

  const filteredHistory = useMemo(
    () =>
      reviewedHistory.filter((item) => {
        if (
          historyStatusFilter !== 'Tümü' &&
          item.status !== historyStatusFilter
        ) {
          return false;
        }
        return matchesSearchAndCategory(item);
      }),
    [reviewedHistory, searchQuery, categoryFilter, historyStatusFilter, locale]
  );

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase(locale);
    return reports.filter((r) => {
      if (reportFilter !== 'Tümü' && r.status !== reportFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.routineTitle} ${r.routineAuthorName} ${r.reporterName} ${r.reason} ${r.details || ''}`.toLocaleLowerCase(
          locale
        );
        return hay.includes(q);
      }
      return true;
    });
  }, [reports, reportFilter, searchQuery, locale]);

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'inceleniyor').length,
    [reports]
  );

  const exportableRoutines = useMemo(
    () => [...filteredPending, ...filteredHistory],
    [filteredPending, filteredHistory]
  );

  const handleBulkStatusMessage = (feedback: string, errMsg: string) => {
    setBulkFeedback(feedback);
    setBulkError(errMsg);
  };

  const handleExportCsv = () => {
    const csvHeaders = t('admin.routinesMod.csvHeaders', {
      returnObjects: true,
    }) as string[];
    const getStatusLabel = (status: SharedRoutineDoc['status']) => {
      if (status === 'yayında') return t('admin.routinesMod.statusPublished');
      if (status === 'reddedildi') return t('admin.routinesMod.statusRejected');
      return t('admin.routinesMod.statusPending');
    };
    exportRowsToCsv(
      'akin-fitness-antrenman-programlari.csv',
      csvHeaders,
      exportableRoutines.map((r) => [
        r.title,
        r.authorName,
        t(`common.categories.${r.category}`, { defaultValue: r.category }),
        r.durationMin,
        r.targetDays,
        getStatusLabel(r.status),
        (r.equipments || []).join(', '),
        r.rejectionReason || '',
        r.reviewedBy || '',
        formatAdminTimestamp(
          r.reviewedAt || r.createdAt,
          locale,
          t('admin.backup.justNow')
        ),
      ])
    );
  };

  const isBulkBusy = Boolean(busyBulkAction);

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#e2e8f0] flex flex-wrap items-center gap-2.5">
              <span>{t('admin.routinesMod.queueTitle')}</span>
              <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold tabular-nums">
                {t('admin.routinesMod.pendingBadge', {
                  count: pendingQueue.length,
                })}
              </span>
              {openReportsCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-md bg-red-500/15 border border-red-500/35 text-red-300 text-xs font-semibold tabular-nums">
                  {t('admin.routinesMod.openReportsBadge', {
                    count: openReportsCount,
                  })}
                </span>
              )}
            </h2>
            <p className="text-xs text-[#94a3b8] mt-1">
              {t('admin.routinesMod.queueDesc')}
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exportableRoutines.length === 0}
            className="px-4 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>
              {t('admin.routinesMod.csvDownload', {
                count: exportableRoutines.length,
              })}
            </span>
          </button>
        </div>

        {bulkFeedback && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs text-[#00ff66]"
          >
            {bulkFeedback}
          </div>
        )}

        {bulkError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 text-xs text-red-300 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{bulkError}</span>
          </div>
        )}

        {/* Arama ve Kategori / Geçmiş Durum Filtreleri */}
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('admin.routinesMod.searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label={t('admin.routinesMod.categoryFilterAria')}
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as CategoryFilter)
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
            >
              <option value="Tümü">
                {t('admin.routinesMod.allCategories')}
              </option>
              <option value="Isınma">{t('common.categories.Isınma')}</option>
              <option value="Kardiyo">{t('common.categories.Kardiyo')}</option>
              <option value="Kuvvet">{t('common.categories.Kuvvet')}</option>
              <option value="Esneklik">
                {t('common.categories.Esneklik')}
              </option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label={t('admin.routinesMod.historyStatusAria')}
              value={historyStatusFilter}
              onChange={(e) =>
                setHistoryStatusFilter(e.target.value as HistoryStatusFilter)
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
            >
              <option value="Tümü">{t('admin.routinesMod.historyAll')}</option>
              <option value="yayında">
                {t('admin.routinesMod.historyPublished')}
              </option>
              <option value="reddedildi">
                {t('admin.routinesMod.historyRejected')}
              </option>
            </select>
          </div>
        </div>

        <PendingRoutinesQueueSection
          loading={loading}
          totalPendingCount={pendingQueue.length}
          filteredPending={filteredPending}
          busyId={busyId}
          isBulkBusy={isBulkBusy}
          rejectionInputs={rejectionInputs}
          rejectionErrors={rejectionErrors}
          onChangeRejectionInput={onChangeRejectionInput}
          onPreview={onPreview}
          onApprove={onApprove}
          onReject={onReject}
          onBulkRoutineDecision={onBulkRoutineDecision}
          onBulkStatusMessage={handleBulkStatusMessage}
        />
      </div>

      <RoutineReportsQueueSection
        reportsLoading={reportsLoading}
        totalReportsCount={reports.length}
        openReportsCount={openReportsCount}
        filteredReports={filteredReports}
        reportFilter={reportFilter}
        onChangeReportFilter={setReportFilter}
        resolvedAdminName={resolvedAdminName}
        busyReportId={busyReportId}
        isBulkBusy={isBulkBusy}
        onResolveReport={onResolveReport}
        onBulkResolveReports={onBulkResolveReports}
        onBulkStatusMessage={handleBulkStatusMessage}
      />

      <ReviewedRoutinesHistorySection
        filteredHistory={filteredHistory}
        resolvedAdminName={resolvedAdminName}
        busyId={busyId}
        onPreview={onPreview}
      />
    </>
  );
}
