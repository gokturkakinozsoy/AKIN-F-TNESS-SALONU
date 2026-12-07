import React, { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Bell,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  LogOut,
  QrCode,
  ScanLine,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  CheckInEntryMethod,
  GymCheckInDoc,
  GymOccupancyDoc,
  UserMembershipDoc,
} from '../../types/fitness';
import type {
  AdminUserOption,
  QrScanOutcome,
} from '../../hooks/useAdminPanelData';
import {
  computeAttendanceStats,
  daysBetweenDates,
  formatTurkishDate,
} from '../../utils/membershipHelpers';
import { exportRowsToCsv } from '../../utils/csvExport';
import OccupancyGaugeCard from '../gym/OccupancyGaugeCard';

interface QrCheckInAdminTabProps {
  checkIns: GymCheckInDoc[];
  memberships: UserMembershipDoc[];
  registeredUsers: AdminUserOption[];
  occupancy?: GymOccupancyDoc;
  todayDateStr: string;
  loading: boolean;
  busyKey: string | null;
  onRecordCheckIn: (
    rawCodeOrUid: string,
    entryMethod: CheckInEntryMethod
  ) => Promise<QrScanOutcome>;
  onRecordCheckOut?: (targetUserId: string, checkInId: string) => Promise<string>;
  onDeleteCheckIn: (docPath: string) => Promise<void>;
  onSendInactivityReminder: (
    memberId: string,
    memberName: string,
    daysInactive: number | null
  ) => Promise<boolean>;
}

export default function QrCheckInAdminTab({
  checkIns,
  memberships,
  registeredUsers,
  occupancy,
  todayDateStr,
  loading,
  busyKey,
  onRecordCheckIn,
  onRecordCheckOut,
  onDeleteCheckIn,
  onSendInactivityReminder,
}: QrCheckInAdminTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const [selectedDate, setSelectedDate] = useState(todayDateStr);
  const [searchQuery, setSearchQuery] = useState('');
  const [manualQrInput, setManualQrInput] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanOutcome, setScanOutcome] = useState<QrScanOutcome | null>(null);
  const [scanError, setScanError] = useState('');
  const [remindedIds, setRemindedIds] = useState<Record<string, boolean>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({
    code: '',
    at: 0,
  });

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const processQrSubmission = async (
    rawCode: string,
    method: CheckInEntryMethod
  ) => {
    setScanError('');
    try {
      const outcome = await onRecordCheckIn(rawCode, method);
      setScanOutcome(outcome);
    } catch (error) {
      setScanError(
        error instanceof Error
          ? error.message
          : t('admin.qr.scanErrorFallback')
      );
    }
  };

  useEffect(() => {
    if (!cameraActive) return;

    let rafId = 0;
    let cancelled = false;

    const startAndScan = async () => {
      try {
        setCameraError('');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const tick = () => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
              );
              const decoded = jsQR(
                imageData.data,
                imageData.width,
                imageData.height,
                { inversionAttempts: 'dontInvert' }
              );
              if (decoded?.data) {
                const now = Date.now();
                if (
                  decoded.data !== lastScannedRef.current.code ||
                  now - lastScannedRef.current.at > 5000
                ) {
                  lastScannedRef.current = { code: decoded.data, at: now };
                  void processQrSubmission(decoded.data, 'QR Okuma');
                }
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        setCameraError(t('admin.qr.cameraError'));
        setCameraActive(false);
      }
    };

    void startAndScan();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, [cameraActive]);

  const dailyCheckIns = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr');
    return checkIns.filter((item) => {
      if (selectedDate && item.checkInDate !== selectedDate) return false;
      if (!q) return true;
      return (
        item.memberName.toLocaleLowerCase('tr').includes(q) ||
        item.userId.toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [checkIns, selectedDate, searchQuery]);

  const memberAttendanceRows = useMemo(() => {
    const byUser = new Map<string, { memberName: string; logs: GymCheckInDoc[] }>();
    for (const item of checkIns) {
      const existing = byUser.get(item.userId) || {
        memberName: item.memberName,
        logs: [],
      };
      existing.logs.push(item);
      byUser.set(item.userId, existing);
    }

    return Array.from(byUser.entries())
      .map(([uid, info]) => {
        const stats = computeAttendanceStats(info.logs, todayDateStr);
        return {
          userId: uid,
          memberName: info.memberName,
          ...stats,
        };
      })
      .sort((a, b) => b.last30DaysCount - a.last30DaysCount);
  }, [checkIns, todayDateStr]);

  const inactiveMembers = useMemo(() => {
    const lastCheckInByUser = new Map<string, string>();
    for (const c of checkIns) {
      const existingDate = lastCheckInByUser.get(c.userId) || '';
      if (c.checkInDate > existingDate) {
        lastCheckInByUser.set(c.userId, c.checkInDate);
      }
    }

    return memberships
      .filter((m) => m.status === 'aktif' && m.endDate >= todayDateStr)
      .map((m) => {
        const lastDate = lastCheckInByUser.get(m.userId) || null;
        const daysInactive = lastDate
          ? daysBetweenDates(lastDate, todayDateStr)
          : daysBetweenDates(m.startDate, todayDateStr);
        return {
          userId: m.userId,
          memberName: m.memberName,
          packageName: m.packageName,
          lastDate,
          daysInactive,
        };
      })
      .filter((row) => row.daysInactive >= 5)
      .sort((a, b) => b.daysInactive - a.daysInactive);
  }, [memberships, checkIns, todayDateStr]);

  const handleManualQrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQrInput.trim()) return;
    await processQrSubmission(manualQrInput, 'QR Okuma');
    setManualQrInput('');
  };

  const handleQuickMemberCheckIn = async () => {
    if (!selectedMemberId) return;
    await processQrSubmission(selectedMemberId, 'Yönetici Girişi');
  };

  const handleExportDailyCsv = () => {
    exportRowsToCsv(
      `akin-fitness-gunluk-girisler-${selectedDate || 'tumu'}.csv`,
      t('admin.qr.csvDailyHeaders', { returnObjects: true }) as string[],
      dailyCheckIns.map((c) => [
        c.checkInDate,
        c.checkInTime,
        c.memberName,
        c.userId,
        t(`admin.qr.entryMethods.${c.entryMethod}`, {
          defaultValue: c.entryMethod,
        }),
        t(`admin.memberships.membershipStatuses.${c.membershipStatus}`, {
          defaultValue: c.membershipStatus,
        }),
      ])
    );
  };

  const handleExportAttendanceCsv = () => {
    exportRowsToCsv(
      `akin-fitness-devam-sikligi-${todayDateStr}.csv`,
      t('admin.qr.csvAttendanceHeaders', { returnObjects: true }) as string[],
      memberAttendanceRows.map((row) => [
        row.memberName,
        row.totalCheckIns,
        row.thisMonthCheckIns,
        row.last30DaysCount,
        row.weeklyFrequency,
        row.lastCheckIn
          ? `${row.lastCheckIn.checkInDate} ${row.lastCheckIn.checkInTime}`
          : '',
      ])
    );
  };

  return (
    <div className="space-y-10">
      {occupancy && (
        <OccupancyGaugeCard occupancy={occupancy} variant="compact" />
      )}

      {/* Turnike / QR Okuyucu */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#e2e8f0] flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#00ff66]" />
              <span>{t('admin.qr.scannerTitle')}</span>
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('admin.qr.scannerDesc')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => (cameraActive ? stopCamera() : setCameraActive(true))}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer self-start sm:self-auto ${
              cameraActive
                ? 'bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25'
                : 'bg-[#00ff66] text-[#121416] hover:bg-[#10b981]'
            }`}
          >
            {cameraActive ? (
              <>
                <CameraOff className="w-4 h-4" />
                <span>{t('admin.qr.closeCamera')}</span>
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" />
                <span>{t('admin.qr.scanWithCamera')}</span>
              </>
            )}
          </button>
        </div>

        {cameraActive && (
          <div className="bg-[#121416] border border-[#00ff66]/30 rounded-xl p-4 flex flex-col items-center gap-3">
            <div className="relative w-full max-w-sm aspect-video rounded-lg overflow-hidden bg-black">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-6 border-2 border-[#00ff66]/60 rounded-lg" />
            </div>
            <canvas ref={canvasRef} className="hidden" />
            <p className="text-xs text-[#94a3b8]">
              {t('admin.qr.cameraHint')}
            </p>
          </div>
        )}

        {cameraError && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
            {cameraError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <form onSubmit={handleManualQrSubmit} className="space-y-2">
            <label className="block text-xs font-medium text-[#e2e8f0]">
              {t('admin.qr.manualInputLabel')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualQrInput}
                onChange={(e) => setManualQrInput(e.target.value)}
                placeholder="AKIN:MEMBER:..."
                className="flex-1 px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              />
              <button
                type="submit"
                disabled={!manualQrInput.trim() || Boolean(busyKey)}
                className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5 shrink-0"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>{t('admin.qr.scanBtn')}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#e2e8f0]">
              {t('admin.qr.quickMemberLabel')}
            </label>
            <div className="flex gap-2">
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="flex-1 px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              >
                <option value="">{t('admin.qr.selectMemberOpt')}</option>
                {registeredUsers.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.displayName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedMemberId || Boolean(busyKey)}
                onClick={() => void handleQuickMemberCheckIn()}
                className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#121416] text-[#00ff66] border border-[#00ff66]/40 hover:bg-[#00ff66] hover:text-[#121416] transition-colors cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5 shrink-0"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{t('admin.qr.recordCheckInBtn')}</span>
              </button>
            </div>
          </div>
        </div>

        {scanOutcome && (
          <div
            role="status"
            className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
              scanOutcome.ok
                ? 'bg-[#00ff66]/10 border-[#00ff66]/35 text-[#e2e8f0]'
                : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {scanOutcome.ok ? (
                <CheckCircle2 className="w-5 h-5 text-[#00ff66] shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <div>
                <p className="font-semibold">{scanOutcome.message}</p>
                <p className="text-[11px] text-[#94a3b8]">
                  {t('admin.qr.outcomeDateTime', {
                    date: formatTurkishDate(scanOutcome.checkInDate, locale),
                    time: scanOutcome.checkInTime,
                  })}
                </p>
              </div>
            </div>
          </div>
        )}

        {scanError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300"
          >
            {scanError}
          </div>
        )}
      </div>

      {/* Günlük Girişler */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
              {t('admin.qr.dailyCheckInsTitle', {
                count: dailyCheckIns.length,
              })}
            </h3>
            <p className="text-xs text-[#94a3b8]">
              {t('admin.qr.dailyCheckInsDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            />
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                selectedDate === ''
                  ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/30'
                  : 'bg-[#121416] text-[#94a3b8] border-white/[0.1]'
              }`}
            >
              {t('admin.qr.allDatesBtn')}
            </button>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('admin.qr.searchMemberPlaceholder')}
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            {dailyCheckIns.length > 0 && (
              <button
                type="button"
                onClick={handleExportDailyCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.1] hover:border-[#00ff66] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#00ff66]" />
                <span>{t('admin.qr.csvDownload')}</span>
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[#94a3b8] py-8 text-center">
            {t('admin.qr.loadingCheckIns')}
          </p>
        ) : dailyCheckIns.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-8 text-center">
            {t('admin.qr.emptyCheckIns')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[#94a3b8] border-b border-white/[0.07]">
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colDateTime')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colMember')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colMethod')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colStatus')}
                  </th>
                  <th className="py-2.5 text-right font-medium">
                    {t('admin.qr.colAction')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {dailyCheckIns.map((chk) => (
                  <tr key={chk.docPath || chk.id}>
                    <td className="py-2.5 pr-3 tabular-nums whitespace-nowrap">
                      <span className="text-[#e2e8f0]">
                        {formatTurkishDate(chk.checkInDate, locale)}
                      </span>{' '}
                      ·{' '}
                      <span className="font-semibold text-[#00ff66]">
                        {chk.checkInTime}
                      </span>
                      {chk.checkOutTime && (
                        <span className="text-amber-300">
                          {' '}
                          → {chk.checkOutTime}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#e2e8f0]">
                      <span>{chk.memberName}</span>
                      {chk.relatedClassTitle && (
                        <span className="block text-[10px] text-[#94a3b8]">
                          {chk.relatedClassTitle}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-[#94a3b8]">
                      {t(`admin.qr.entryMethods.${chk.entryMethod}`, {
                        defaultValue: chk.entryMethod,
                      })}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          chk.membershipStatus === 'aktif'
                            ? 'bg-[#00ff66]/15 text-[#00ff66]'
                            : chk.membershipStatus === 'dondurulmuş'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {t(
                          `admin.memberships.membershipStatuses.${chk.membershipStatus}`,
                          { defaultValue: chk.membershipStatus }
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!chk.checkOutTime && onRecordCheckOut && (
                          <button
                            type="button"
                            disabled={busyKey === `chkout_${chk.id}`}
                            onClick={() =>
                              void onRecordCheckOut(chk.userId, chk.id)
                            }
                            className="px-2 py-1 rounded text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <LogOut className="w-3 h-3" />
                            <span>{t('admin.qr.checkOutBtn')}</span>
                          </button>
                        )}
                        {chk.docPath && (
                          <button
                            type="button"
                            disabled={busyKey === chk.docPath}
                            onClick={() => void onDeleteCheckIn(chk.docPath!)}
                            aria-label={t('admin.qr.deleteCheckInAria')}
                            className="p-1.5 rounded text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Üye Devam Sıklığı Özeti */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#00ff66]" />
            <div>
              <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
                {t('admin.qr.attendanceTitle')}
              </h3>
              <p className="text-xs text-[#94a3b8]">
                {t('admin.qr.attendanceDesc')}
              </p>
            </div>
          </div>
          {memberAttendanceRows.length > 0 && (
            <button
              type="button"
              onClick={handleExportAttendanceCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.1] hover:border-[#00ff66] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('admin.qr.csvDownload')}</span>
            </button>
          )}
        </div>

        {memberAttendanceRows.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-6 text-center">
            {t('admin.qr.emptyAttendance')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[#94a3b8] border-b border-white/[0.07]">
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colMember')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colWeeklyFreq')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colLast30Days')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colThisMonth')}
                  </th>
                  <th className="py-2.5 pr-3 font-medium">
                    {t('admin.qr.colTotal')}
                  </th>
                  <th className="py-2.5 text-right font-medium">
                    {t('admin.qr.colLastCheckIn')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {memberAttendanceRows.map((row) => (
                  <tr key={row.userId}>
                    <td className="py-2.5 pr-3 font-medium text-[#e2e8f0]">
                      {row.memberName}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#00ff66] tabular-nums">
                      {t('admin.qr.daysPerWeekVal', {
                        count: row.weeklyFrequency,
                      })}
                    </td>
                    <td className="py-2.5 pr-3 text-[#e2e8f0] tabular-nums">
                      {t('admin.qr.entriesVal', {
                        count: row.last30DaysCount,
                      })}
                    </td>
                    <td className="py-2.5 pr-3 text-[#94a3b8] tabular-nums">
                      {t('admin.qr.entriesVal', {
                        count: row.thisMonthCheckIns,
                      })}
                    </td>
                    <td className="py-2.5 pr-3 text-[#94a3b8] tabular-nums">
                      {row.totalCheckIns}
                    </td>
                    <td className="py-2.5 text-right text-[#94a3b8] tabular-nums whitespace-nowrap">
                      {row.lastCheckIn
                        ? `${formatTurkishDate(
                            row.lastCheckIn.checkInDate,
                            locale
                          )} · ${row.lastCheckIn.checkInTime}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Uzun Süredir Salona Gelmeyen Üyeler & Bildirim Gönderimi */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-300" />
            <div>
              <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
                {t('admin.qr.inactiveTitle', {
                  count: inactiveMembers.length,
                })}
              </h3>
              <p className="text-xs text-[#94a3b8]">
                {t('admin.qr.inactiveDesc')}
              </p>
            </div>
          </div>
        </div>

        {inactiveMembers.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-4">
            {t('admin.qr.emptyInactive')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {inactiveMembers.map((row) => {
              const isSending = busyKey === `remind_${row.userId}`;
              const alreadySent = Boolean(remindedIds[row.userId]);
              return (
                <div
                  key={row.userId}
                  className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-[#e2e8f0]">
                      {row.memberName}
                    </p>
                    <p className="text-[11px] text-[#94a3b8] tabular-nums mt-0.5">
                      {row.packageName} ·{' '}
                      {row.lastDate
                        ? t('admin.qr.lastEntryDaysAgo', {
                            date: formatTurkishDate(row.lastDate, locale),
                            days: row.daysInactive,
                          })
                        : t('admin.qr.noEntrySinceStart', {
                            days: row.daysInactive,
                          })}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isSending || alreadySent}
                    onClick={async () => {
                      const ok = await onSendInactivityReminder(
                        row.userId,
                        row.memberName,
                        row.lastDate ? row.daysInactive : null
                      );
                      if (ok) {
                        setRemindedIds((prev) => ({
                          ...prev,
                          [row.userId]: true,
                        }));
                      }
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center transition-colors disabled:opacity-60 ${
                      alreadySent
                        ? 'bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/35'
                        : 'bg-[#1a1d20] text-amber-300 border border-amber-500/35 hover:bg-amber-500/15'
                    }`}
                  >
                    {alreadySent ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t('admin.qr.reminderSent')}</span>
                      </>
                    ) : (
                      <>
                        <Bell className="w-3.5 h-3.5" />
                        <span>
                          {isSending
                            ? t('admin.qr.sending')
                            : t('admin.qr.sendReminder')}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
