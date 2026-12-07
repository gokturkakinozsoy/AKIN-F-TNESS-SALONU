import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  HardDriveDownload,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  AdminBackupDoc,
  AdminBackupScope,
  GymCheckInDoc,
  MembershipPaymentDoc,
  UserMembershipDoc,
} from '../../types/fitness';
import type { AdminOverviewAnalytics } from '../../utils/adminAnalytics';
import type { AdminUserOption } from '../../hooks/useAdminPanelData';
import {
  exportAdminExcelWorkbook,
  exportAdminPdfReport,
} from '../../utils/reportExport';
import {
  verifyBackupArchiveJson,
  type BackupVerificationResult,
} from '../../services/adminBackupService';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import {
  getCsvTemplateContent,
  validateAndParseCsvImport,
  type CsvGroupClassRow,
  type CsvImportTargetType,
  type CsvImportValidationResult,
  type CsvMembershipPackageRow,
  type CsvSharedRoutineRow,
  type ParsedCsvValidatedRow,
} from '../../utils/csvImport';

interface BackupAndReportsTabProps {
  analytics: AdminOverviewAnalytics;
  registeredUsers: AdminUserOption[];
  memberships: UserMembershipDoc[];
  payments: MembershipPaymentDoc[];
  checkIns: GymCheckInDoc[];
  adminName: string;
  backups: AdminBackupDoc[];
  backupsLoading: boolean;
  busyKey: string | null;
  onCreateBackup: (
    scope: AdminBackupScope,
    notes?: string
  ) => Promise<{ backupId: string; totalRecords: number; checksum: string }>;
  onDeleteBackupRecord: (backupId: string) => Promise<void>;
  onImportCsv?: (
    targetType: CsvImportTargetType,
    rows: ParsedCsvValidatedRow[]
  ) => Promise<number>;
}

const BACKUP_SCOPES: AdminBackupScope[] = [
  'full-snapshot',
  'memberships-payments',
  'workouts-analytics',
];

const CSV_TARGETS: CsvImportTargetType[] = [
  'groupClasses',
  'sharedRoutines',
  'membershipPackages',
];

export default function BackupAndReportsTab({
  analytics,
  registeredUsers,
  memberships,
  payments,
  checkIns,
  adminName,
  backups,
  backupsLoading,
  busyKey,
  onCreateBackup,
  onDeleteBackupRecord,
  onImportCsv,
}: BackupAndReportsTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const [selectedScope, setSelectedScope] =
    useState<AdminBackupScope>('full-snapshot');
  const [backupNotes, setBackupNotes] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [verification, setVerification] =
    useState<BackupVerificationResult | null>(null);

  const [csvTarget, setCsvTarget] =
    useState<CsvImportTargetType>('groupClasses');
  const [csvFileName, setCsvFileName] = useState('');
  const [csvValidation, setCsvValidation] =
    useState<CsvImportValidationResult | null>(null);

  const daysSinceLastBackup = useMemo(() => {
    const latest = backups[0]?.createdAt?.seconds;
    if (!latest) return null;
    const diffMs = Date.now() - latest * 1000;
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  }, [backups]);

  const handleRunBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await onCreateBackup(selectedScope, backupNotes);
      setBackupNotes('');
      setStatusMessage(
        t('admin.backup.backupCreatedMsg', {
          count: res.totalRecords,
          checksum: res.checksum,
        })
      );
    } catch (err) {
      setErrorMessage(getFriendlyErrorMessage(err).message);
    }
  };

  const handleDownloadExcel = () => {
    setErrorMessage('');
    try {
      exportAdminExcelWorkbook({
        analytics,
        registeredUsers,
        memberships,
        payments,
        checkIns,
        adminName,
      });
      setStatusMessage(t('admin.backup.excelDownloadedMsg'));
    } catch (err) {
      setErrorMessage(getFriendlyErrorMessage(err).message);
    }
  };

  const handleDownloadPdf = () => {
    setErrorMessage('');
    try {
      exportAdminPdfReport({
        analytics,
        registeredUsers,
        memberships,
        payments,
        checkIns,
        adminName,
      });
      setStatusMessage(t('admin.backup.pdfDownloadedMsg'));
    } catch (err) {
      setErrorMessage(getFriendlyErrorMessage(err).message);
    }
  };

  const handleVerifyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setVerification(verifyBackupArchiveJson(file.name, text));
    } catch {
      setVerification({
        valid: false,
        fileName: file.name,
        collectionsSummary: [],
        error: t('admin.backup.verifyReadErr'),
      });
    }
    e.target.value = '';
  };

  const handleDownloadCsvTemplate = () => {
    const tpl = getCsvTemplateContent(csvTarget);
    const blob = new Blob([tpl.content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = tpl.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    setStatusMessage('');
    try {
      const text = await file.text();
      setCsvFileName(file.name);
      const parsed = validateAndParseCsvImport(csvTarget, text);
      setCsvValidation(parsed);
    } catch {
      setErrorMessage(t('admin.backup.csvReadErr'));
    }
    e.target.value = '';
  };

  const handleCommitCsvImport = async () => {
    if (!onImportCsv || !csvValidation || csvValidation.validRows.length === 0) {
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    try {
      const count = await onImportCsv(
        csvValidation.targetType,
        csvValidation.validRows
      );
      setStatusMessage(
        t('admin.backup.csvImportedMsg', {
          target: t(`admin.backup.csvTargets.${csvValidation.targetType}`),
          count,
        })
      );
      setCsvValidation(null);
      setCsvFileName('');
    } catch (err) {
      setErrorMessage(getFriendlyErrorMessage(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#e2e8f0] flex items-center gap-2">
            <DatabaseBackup className="w-5 h-5 text-[#00ff66]" />
            <span>{t('admin.backup.title')}</span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-1">
            {t('admin.backup.subtitle')}
          </p>
        </div>

        <div className="text-xs px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.08] text-[#94a3b8] tabular-nums self-start sm:self-auto">
          {daysSinceLastBackup === null
            ? t('admin.backup.noBackupYet')
            : daysSinceLastBackup === 0
            ? t('admin.backup.lastBackupToday')
            : t('admin.backup.lastBackupDaysAgo', { days: daysSinceLastBackup })}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs text-[#00ff66]"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300"
        >
          {errorMessage}
        </div>
      )}

      {/* Bölüm 1: Excel & PDF Yönetici Raporları */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#e2e8f0]">
            {t('admin.backup.reportsTitle')}
          </h3>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            {t('admin.backup.reportsDesc')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#121416] border border-white/[0.07] rounded-xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#e2e8f0]">
                <FileSpreadsheet className="w-4 h-4 text-[#00ff66]" />
                <span>{t('admin.backup.excelTitle')}</span>
              </div>
              <p className="text-xs text-[#94a3b8] leading-relaxed">
                {t('admin.backup.excelDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] font-semibold text-xs hover:bg-[#10b981] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{t('admin.backup.excelBtn')}</span>
            </button>
          </div>

          <div className="bg-[#121416] border border-white/[0.07] rounded-xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#e2e8f0]">
                <FileText className="w-4 h-4 text-[#38bdf8]" />
                <span>{t('admin.backup.pdfTitle')}</span>
              </div>
              <p className="text-xs text-[#94a3b8] leading-relaxed">
                {t('admin.backup.pdfDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.15] hover:border-[#38bdf8] font-semibold text-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#38bdf8]" />
              <span>{t('admin.backup.pdfBtn')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bölüm 2: Veri Yedekleme Al & Bütünlük Doğrula */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleRunBackup}
          className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
              <HardDriveDownload className="w-4 h-4 text-[#00ff66]" />
              <span>{t('admin.backup.createBackupTitle')}</span>
            </h3>
            <p className="text-xs text-[#94a3b8] mt-1">
              {t('admin.backup.createBackupDesc')}
            </p>
          </div>

          <div>
            <label
              htmlFor="backup-scope-select"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('admin.backup.scopeLabel')}
            </label>
            <select
              id="backup-scope-select"
              value={selectedScope}
              onChange={(e) =>
                setSelectedScope(e.target.value as AdminBackupScope)
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            >
              {BACKUP_SCOPES.map((scope) => (
                <option key={scope} value={scope}>
                  {t(`admin.backup.scopes.${scope}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="backup-notes-input"
              className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
            >
              {t('admin.backup.notesLabel')}
            </label>
            <input
              id="backup-notes-input"
              type="text"
              maxLength={240}
              value={backupNotes}
              onChange={(e) => setBackupNotes(e.target.value)}
              placeholder={t('admin.backup.notesPlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs sm:text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
            />
          </div>

          <button
            type="submit"
            disabled={busyKey === 'backup_create'}
            className="min-h-[44px] w-full px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] font-semibold text-xs sm:text-sm hover:bg-[#10b981] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <HardDriveDownload className="w-4 h-4" />
            <span>
              {busyKey === 'backup_create'
                ? t('admin.backup.creatingBackup')
                : t('admin.backup.createBackupBtn')}
            </span>
          </button>
        </form>

        {/* Yedek Dosyası Bütünlük Doğrulayıcı */}
        <div className="lg:col-span-6 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#38bdf8]" />
              <span>{t('admin.backup.verifyTitle')}</span>
            </h3>
            <p className="text-xs text-[#94a3b8] mt-1">
              {t('admin.backup.verifyDesc')}
            </p>
          </div>

          <label className="min-h-[44px] w-full px-4 py-3 rounded-lg bg-[#121416] border border-dashed border-white/[0.2] hover:border-[#00ff66] text-xs font-medium text-[#e2e8f0] flex items-center justify-center gap-2 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-[#00ff66]" />
            <span>{t('admin.backup.chooseJsonBtn')}</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleVerifyFile(e)}
              className="hidden"
            />
          </label>

          {verification && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-2 ${
                verification.valid
                  ? 'bg-[#00ff66]/10 border-[#00ff66]/30 text-[#e2e8f0]'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {verification.valid ? (
                  <CheckCircle2 className="w-4 h-4 text-[#00ff66] shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <span className="truncate">{verification.fileName}</span>
              </div>
              {verification.error ? (
                <p>{verification.error}</p>
              ) : (
                <>
                  <p className="text-[#94a3b8] tabular-nums">
                    {t('admin.backup.verifiedSummary', {
                      count: verification.totalRecords,
                      scope: verification.scope || '-',
                    })}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {verification.collectionsSummary.map((col) => (
                      <span
                        key={col.name}
                        className="px-2 py-0.5 rounded bg-[#121416] text-[11px] text-[#e2e8f0] tabular-nums"
                      >
                        {col.name}: {col.count}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bölüm 2b: CSV İçe Aktarma (Grup Dersleri / Programlar / Paketler) */}
      {onImportCsv && (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#e2e8f0] flex items-center gap-2">
                <FileUp className="w-4 h-4 text-[#00ff66]" />
                <span>{t('admin.backup.csvImportTitle')}</span>
              </h3>
              <p className="text-xs text-[#94a3b8] mt-1">
                {t('admin.backup.csvImportDesc')}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.14] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('admin.backup.downloadTemplateBtn')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-5">
              <label
                htmlFor="csv-target-select"
                className="block text-xs font-medium text-[#94a3b8] mb-1.5"
              >
                {t('admin.backup.targetTableLabel')}
              </label>
              <select
                id="csv-target-select"
                value={csvTarget}
                onChange={(e) => {
                  setCsvTarget(e.target.value as CsvImportTargetType);
                  setCsvValidation(null);
                  setCsvFileName('');
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              >
                {CSV_TARGETS.map((key) => (
                  <option key={key} value={key}>
                    {t(`admin.backup.csvTargets.${key}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-7">
              <span className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                {t('admin.backup.uploadCsvLabel')}
              </span>
              <label className="min-h-[42px] w-full px-4 py-2 rounded-lg bg-[#121416] border border-dashed border-white/[0.2] hover:border-[#00ff66] text-xs font-medium text-[#e2e8f0] flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[#00ff66]" />
                <span>
                  {csvFileName ? csvFileName : t('admin.backup.chooseCsvBtn')}
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => void handleCsvFileSelected(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {csvValidation && (
            <div className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[#e2e8f0] font-semibold tabular-nums">
                    {t('admin.backup.totalRowsScanned', {
                      count: csvValidation.totalRows,
                    })}
                  </span>
                  <span className="text-[#00ff66] font-semibold tabular-nums">
                    {t('admin.backup.validRowsCount', {
                      count: csvValidation.validRows.length,
                    })}
                  </span>
                  {csvValidation.errors.length > 0 && (
                    <span className="text-amber-300 font-semibold tabular-nums">
                      {t('admin.backup.errorRowsCount', {
                        count: csvValidation.errors.length,
                      })}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCsvValidation(null);
                      setCsvFileName('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                  >
                    {t('admin.backup.clearBtn')}
                  </button>
                  <button
                    type="button"
                    disabled={
                      csvValidation.validRows.length === 0 ||
                      busyKey === 'csv_import'
                    }
                    onClick={() => void handleCommitCsvImport()}
                    className="px-4 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] cursor-pointer disabled:opacity-45 whitespace-nowrap"
                  >
                    {busyKey === 'csv_import'
                      ? t('admin.backup.importingBtn')
                      : t('admin.backup.confirmImportBtn', {
                          count: csvValidation.validRows.length,
                        })}
                  </button>
                </div>
              </div>

              {csvValidation.errors.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 space-y-1 max-h-36 overflow-y-auto">
                  {csvValidation.errors.map((err, idx) => (
                    <p key={idx} className="text-[11px] text-amber-200">
                      <strong>
                        {t('admin.backup.rowErrorPrefix', {
                          row: err.rowNumber,
                        })}
                      </strong>{' '}
                      {err.message}
                    </p>
                  ))}
                </div>
              )}

              {csvValidation.validRows.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[540px]">
                    <thead>
                      <tr className="text-[#94a3b8] border-b border-white/[0.08]">
                        <th className="py-2 pr-3 font-medium">#</th>
                        <th className="py-2 pr-3 font-medium">
                          {t('admin.backup.colTitleName')}
                        </th>
                        <th className="py-2 pr-3 font-medium">
                          {t('admin.backup.colCategoryType')}
                        </th>
                        <th className="py-2 pr-3 font-medium">
                          {t('admin.backup.colSummaryDetail')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {csvValidation.validRows.slice(0, 8).map((row, i) => {
                        if (csvValidation.targetType === 'groupClasses') {
                          const c = row as CsvGroupClassRow;
                          return (
                            <tr key={i}>
                              <td className="py-2 pr-3 text-[#94a3b8] tabular-nums">
                                {i + 1}
                              </td>
                              <td className="py-2 pr-3 text-[#e2e8f0] font-semibold">
                                {c.title}
                              </td>
                              <td className="py-2 pr-3 text-[#00ff66]">
                                {t(`admin.classes.categories.${c.category}`, {
                                  defaultValue: c.category,
                                })}{' '}
                                ·{' '}
                                {t(`common.levels.${c.level}`, {
                                  defaultValue: c.level,
                                })}
                              </td>
                              <td className="py-2 pr-3 text-[#cbd5e1] tabular-nums">
                                {t('admin.backup.csvClassRow', {
                                  day: t(`admin.classes.days.${c.dayOfWeek}`, {
                                    defaultValue: c.dayOfWeek,
                                  }),
                                  time: c.startTime,
                                  instructor: c.instructorName,
                                  capacity: c.capacity,
                                })}
                              </td>
                            </tr>
                          );
                        }
                        if (csvValidation.targetType === 'sharedRoutines') {
                          const r = row as CsvSharedRoutineRow;
                          const translatedStatus =
                            r.status === 'yayında'
                              ? t('admin.routinesMod.statusPublished')
                              : r.status === 'onay bekliyor'
                              ? t('admin.routinesMod.statusPending')
                              : r.status;
                          return (
                            <tr key={i}>
                              <td className="py-2 pr-3 text-[#94a3b8] tabular-nums">
                                {i + 1}
                              </td>
                              <td className="py-2 pr-3 text-[#e2e8f0] font-semibold">
                                {r.title}
                              </td>
                              <td className="py-2 pr-3 text-[#00ff66]">
                                {t(`common.categories.${r.category}`, {
                                  defaultValue: r.category,
                                })}{' '}
                                · {translatedStatus}
                              </td>
                              <td className="py-2 pr-3 text-[#cbd5e1] tabular-nums">
                                {t('admin.backup.csvRoutineRow', {
                                  duration: r.durationMin,
                                  days: r.targetDays,
                                  equipCount: r.equipments.length,
                                })}
                              </td>
                            </tr>
                          );
                        }
                        const p = row as CsvMembershipPackageRow;
                        return (
                          <tr key={i}>
                            <td className="py-2 pr-3 text-[#94a3b8] tabular-nums">
                              {i + 1}
                            </td>
                            <td className="py-2 pr-3 text-[#e2e8f0] font-semibold">
                              {p.name} ({p.packageId})
                            </td>
                            <td className="py-2 pr-3 text-[#00ff66] tabular-nums">
                              {t('admin.backup.csvPackageDuration', {
                                months: p.durationMonths,
                              })}
                            </td>
                            <td className="py-2 pr-3 text-[#cbd5e1] tabular-nums">
                              {t('admin.backup.csvPackageDetail', {
                                price: p.priceTry,
                                featCount: p.features.length,
                              })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {csvValidation.validRows.length > 8 && (
                    <p className="text-[11px] text-[#94a3b8] pt-2 tabular-nums">
                      {t('admin.backup.previewLimitNote', {
                        count: csvValidation.validRows.length,
                      })}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bölüm 3: Yedekleme Geçmişi */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#e2e8f0]">
              {t('admin.backup.historyTitle')}
            </h3>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('admin.backup.historyDesc')}
            </p>
          </div>
          <span className="text-xs text-[#94a3b8] tabular-nums">
            {t('admin.backup.recordsCount', { count: backups.length })}
          </span>
        </div>

        {backupsLoading ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('admin.backup.loadingHistory')}
          </p>
        ) : backups.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('admin.backup.emptyHistory')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[640px]">
              <thead>
                <tr className="text-[#94a3b8] border-b border-white/[0.08]">
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.backup.colDate')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.backup.colScope')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.backup.colRecords')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.backup.colChecksum')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.backup.colAdminNote')}
                  </th>
                  <th className="py-2.5 text-right font-medium">
                    {t('admin.backup.colAction')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {backups.map((b) => {
                  const dateLabel = b.createdAt?.seconds
                    ? new Date(b.createdAt.seconds * 1000).toLocaleString(
                        locale,
                        {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )
                    : t('admin.backup.justNow');
                  return (
                    <tr key={b.id}>
                      <td className="py-3 pr-3 text-[#e2e8f0] tabular-nums whitespace-nowrap">
                        {dateLabel}
                      </td>
                      <td className="py-3 pr-3 text-[#e2e8f0]">
                        {t(`admin.backup.scopes.${b.scope}`, {
                          defaultValue: b.scope,
                        })}
                      </td>
                      <td className="py-3 pr-3 text-[#00ff66] font-semibold tabular-nums">
                        {b.totalRecords}
                      </td>
                      <td className="py-3 pr-3 text-[#94a3b8] font-mono text-[11px]">
                        {b.checksum}
                      </td>
                      <td className="py-3 pr-3 text-[#94a3b8]">
                        <span className="text-[#e2e8f0]">{b.createdByName}</span>
                        {b.notes ? ` · ${b.notes}` : ''}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          disabled={busyKey === `backup_del_${b.id}`}
                          onClick={() => void onDeleteBackupRecord(b.id)}
                          aria-label={t('admin.backup.deleteBackupAria')}
                          className="p-2 rounded-lg text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
