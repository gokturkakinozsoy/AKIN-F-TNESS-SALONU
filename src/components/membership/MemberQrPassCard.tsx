import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Activity,
  CalendarCheck2,
  Check,
  Copy,
  Download,
  Flame,
  LogOut,
  QrCode,
  ScanLine,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  GymCheckInDoc,
  MembershipStatus,
  UserMembershipDoc,
} from '../../types/fitness';
import {
  type AttendanceStats,
  type AttendanceStreakSummary,
  formatTurkishDate,
} from '../../utils/membershipHelpers';

interface MemberQrPassCardProps {
  memberName: string;
  qrValue: string;
  membership: UserMembershipDoc | null;
  effectiveStatus: MembershipStatus | 'yok';
  attendanceStats: AttendanceStats;
  attendanceStreak?: AttendanceStreakSummary;
  lastOpenCheckIn?: GymCheckInDoc | null;
  busyAction: boolean;
  onSelfCheckIn: () => Promise<void>;
  onSelfCheckOut?: (checkInId: string) => Promise<void>;
  compact?: boolean;
}

export default function MemberQrPassCard({
  memberName,
  qrValue,
  membership,
  effectiveStatus,
  attendanceStats,
  attendanceStreak,
  lastOpenCheckIn,
  busyAction,
  onSelfCheckIn,
  onSelfCheckOut,
  compact = false,
}: MemberQrPassCardProps) {
  const { t } = useTranslation();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!qrValue) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(qrValue, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [qrValue]);

  const handleCopyCode = async () => {
    if (!qrValue) return;
    try {
      await navigator.clipboard.writeText(qrValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard izin hatasında sessizce geç
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `akin-fitness-qr-${memberName.toLowerCase().replace(/\s+/g, '-')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const statusBadge = (() => {
    switch (effectiveStatus) {
      case 'aktif':
        return 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/30';
      case 'dondurulmuş':
        return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
      case 'süresi dolmuş':
        return 'bg-red-500/15 text-red-300 border-red-500/30';
      default:
        return 'bg-white/[0.06] text-[#94a3b8] border-white/10';
    }
  })();

  const statusLabel =
    effectiveStatus === 'yok'
      ? t('membership.statusNoActive')
      : effectiveStatus === 'aktif'
      ? t('membership.statusActiveMember')
      : effectiveStatus === 'dondurulmuş'
      ? t('membership.statusFrozen')
      : t('membership.statusExpired');

  const canCheckIn = effectiveStatus === 'aktif';

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#00ff66] flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5" />
            <span>{t('membership.qrCardTitle')}</span>
          </p>
          <h3 className="font-display text-xl font-bold text-[#e2e8f0] mt-1">
            {memberName}
          </h3>
          {membership && (
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {membership.packageName} · {t('membership.endDate')}:{' '}
              {formatTurkishDate(membership.endDate)}
            </p>
          )}
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-1 rounded border shrink-0 ${statusBadge}`}
        >
          {statusLabel}
        </span>
      </div>

      <div
        className={`flex flex-col ${
          compact ? 'sm:flex-row' : 'md:flex-row'
        } items-center gap-6 bg-[#121416] border border-white/[0.07] rounded-xl p-5`}
      >
        <div className="shrink-0 flex flex-col items-center gap-2">
          <div className="bg-white p-2.5 rounded-xl shadow-lg">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`${memberName} QR`}
                className="w-36 h-36 sm:w-40 sm:h-40 block"
              />
            ) : (
              <div className="w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center text-slate-600 text-xs">
                {t('membership.qrPreparing')}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-[#1a1d20] text-[#94a3b8] border border-white/[0.08] hover:text-[#e2e8f0] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#00ff66]" />
                  <span>{t('membership.copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>{t('membership.copyCode')}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-[#1a1d20] text-[#94a3b8] border border-white/[0.08] hover:text-[#e2e8f0] transition-colors cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3 h-3" />
              <span>{t('membership.downloadPng')}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 w-full space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#1a1d20] border border-white/[0.06] rounded-lg p-3">
              <p className="text-[11px] text-[#94a3b8]">{t('membership.weeklyFreq')}</p>
              <p className="font-display text-lg font-bold text-[#00ff66] tabular-nums mt-0.5">
                {attendanceStats.weeklyFrequency}
                <span className="text-[11px] font-normal text-[#94a3b8] ml-1">
                  {t('membership.daysPerWeek')}
                </span>
              </p>
            </div>
            <div className="bg-[#1a1d20] border border-white/[0.06] rounded-lg p-3">
              <p className="text-[11px] text-[#94a3b8]">{t('membership.thisMonthCheckIns')}</p>
              <p className="font-display text-lg font-bold text-[#e2e8f0] tabular-nums mt-0.5">
                {attendanceStats.thisMonthCheckIns}
              </p>
            </div>
            <div className="bg-[#1a1d20] border border-white/[0.06] rounded-lg p-3">
              <p className="text-[11px] text-[#94a3b8]">{t('membership.totalCheckIns')}</p>
              <p className="font-display text-lg font-bold text-[#e2e8f0] tabular-nums mt-0.5">
                {attendanceStats.totalCheckIns}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-[#94a3b8]">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarCheck2 className="w-4 h-4 text-[#00ff66] shrink-0" />
              <span className="truncate">
                {attendanceStats.lastCheckIn
                  ? `${t('membership.lastCheckInPrefix')} ${formatTurkishDate(attendanceStats.lastCheckIn.checkInDate)} · ${attendanceStats.lastCheckIn.checkInTime}${
                      attendanceStats.lastCheckIn.checkOutTime
                        ? ` (${t('membership.checkOutPrefix')} ${attendanceStats.lastCheckIn.checkOutTime})`
                        : ''
                    }`
                  : t('membership.noCheckInsYet')}
              </span>
            </div>
            {attendanceStreak && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 shrink-0 tabular-nums">
                <Flame className="w-3.5 h-3.5" />
                {t('membership.streakWeeks', {
                  count: attendanceStreak.currentWeeklyStreak,
                })}
              </span>
            )}
          </div>

          {attendanceStreak && (
            <div className="bg-[#1a1d20] border border-white/[0.06] rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#94a3b8]">
                  {t('membership.last14DaysAttendance')}
                </span>
                <span className="text-[#e2e8f0] font-semibold tabular-nums">
                  {attendanceStreak.activeDaysLast14}/14 {t('workouts.daysWord')} ·{' '}
                  {t('membership.bestStreak', {
                    count: attendanceStreak.bestWeeklyStreak,
                  })}
                </span>
              </div>
              <div className="grid grid-cols-7 sm:grid-cols-14 gap-1">
                {attendanceStreak.last14Days.map((cell) => (
                  <div
                    key={cell.date}
                    title={`${formatTurkishDate(cell.date)} — ${cell.count}`}
                    className={`flex flex-col items-center justify-center py-1 rounded border text-[10px] tabular-nums ${
                      cell.checkedIn
                        ? 'bg-[#00ff66]/20 border-[#00ff66]/45 text-[#00ff66] font-bold'
                        : 'bg-[#121416] border-white/[0.06] text-[#94a3b8]/70'
                    }`}
                  >
                    <span className="text-[9px] leading-none">{cell.shortDay.slice(0, 2)}</span>
                    <span className="mt-0.5 leading-none">{cell.dayNum}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={!canCheckIn || busyAction}
              onClick={() => void onSelfCheckIn()}
              className="flex-1 py-2.5 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer bg-[#00ff66] text-[#121416] hover:bg-[#10b981] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ScanLine className="w-4 h-4 shrink-0" />
              <span>
                {busyAction
                  ? t('common.processing')
                  : canCheckIn
                  ? t('membership.checkInBtnActive')
                  : effectiveStatus === 'dondurulmuş'
                  ? t('membership.checkInBtnFrozen')
                  : effectiveStatus === 'süresi dolmuş'
                  ? t('membership.checkInBtnExpired')
                  : t('membership.checkInBtnNone')}
              </span>
            </button>

            {lastOpenCheckIn && onSelfCheckOut && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void onSelfCheckOut(lastOpenCheckIn.id)}
                className="py-2.5 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer bg-[#1a1d20] text-amber-300 border border-amber-500/35 hover:bg-amber-500/15 disabled:opacity-45 shrink-0"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{t('membership.checkOutBtn')}</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#94a3b8] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
            <span>{t('membership.qrHint')}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
