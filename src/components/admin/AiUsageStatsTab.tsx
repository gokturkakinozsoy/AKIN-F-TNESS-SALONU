import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  BarChart3,
  Download,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AdminAiUsageDoc } from '../../types/fitness';
import { formatAdminTimestamp } from '../../hooks/useAdminPanelData';
import { exportRowsToCsv } from '../../utils/csvExport';

interface AiUsageStatsTabProps {
  logs: AdminAiUsageDoc[];
  userDisplayNames: Record<string, string>;
  loading: boolean;
  todayDateStr: string;
  stats: {
    todayRequests: number;
    totalTrackedRequests: number;
    uniqueUsersCount: number;
    cappedTodayCount: number;
    dailyTotals: Array<{ date: string; requests: number; users: number }>;
  };
}

export default function AiUsageStatsTab({
  logs,
  userDisplayNames,
  loading,
  todayDateStr,
  stats,
}: AiUsageStatsTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>('Tümü');
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);

  const chronologicalTrend = useMemo(
    () => [...stats.dailyTotals].slice(0, 14).reverse(),
    [stats.dailyTotals]
  );

  const activeTrendIdx =
    hoveredTrendIdx !== null && hoveredTrendIdx < chronologicalTrend.length
      ? hoveredTrendIdx
      : chronologicalTrend.length > 0
      ? chronologicalTrend.length - 1
      : null;

  const availableDates = useMemo(() => {
    const dates = new Set<string>();
    for (const log of logs) {
      if (log.date) dates.add(log.date);
    }
    return Array.from(dates).sort((a, b) => b.localeCompare(a));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return logs.filter((log) => {
      if (selectedDate !== 'Tümü' && log.date !== selectedDate) {
        return false;
      }
      if (q) {
        const displayName = (userDisplayNames[log.userId] || '').toLocaleLowerCase(
          'tr-TR'
        );
        const uid = log.userId.toLocaleLowerCase('tr-TR');
        return displayName.includes(q) || uid.includes(q) || log.date.includes(q);
      }
      return true;
    });
  }, [logs, selectedDate, searchQuery, userDisplayNames]);

  const handleExportCsv = () => {
    const rawHeaders = t('admin.aiUsage.csvHeaders', { returnObjects: true });
    const csvHeaders = Array.isArray(rawHeaders)
      ? rawHeaders.map(String)
      : [
          'Tarih',
          'Üye Adı',
          'Kullanıcı UID',
          'Günlük Kullanım',
          'Günlük Kota',
          'Son Pencere İstek',
          'Son Güncelleme',
        ];
    exportRowsToCsv(
      `akin-fitness-ai-kullanim-${todayDateStr}.csv`,
      csvHeaders,
      filteredLogs.map((l) => [
        l.date,
        userDisplayNames[l.userId] || t('common.member'),
        l.userId,
        l.count,
        20,
        l.windowCount ?? 0,
        formatAdminTimestamp(l.updatedAt, locale, t('admin.backup.justNow')),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#e2e8f0] flex items-center gap-2.5">
            <span>{t('admin.aiUsage.title')}</span>
            <span className="px-2.5 py-0.5 rounded-md bg-[#00ff66]/15 border border-[#00ff66]/35 text-[#00ff66] text-xs font-semibold tabular-nums">
              {t('admin.aiUsage.todayBadge', { count: stats.todayRequests })}
            </span>
          </h2>
          <p className="text-xs text-[#94a3b8] mt-1">
            {t('admin.aiUsage.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredLogs.length === 0}
          className="px-4 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-[#00ff66]" />
          <span>
            {t('admin.aiUsage.csvDownload', { count: filteredLogs.length })}
          </span>
        </button>
      </div>

      {/* KPI Kartları */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('admin.aiUsage.kpiToday', { date: todayDateStr })}
            </span>
            <p className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
              {stats.todayRequests}
            </p>
          </div>
          <Sparkles className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('admin.aiUsage.kpiTotalTracked')}
            </span>
            <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
              {stats.totalTrackedRequests}
            </p>
          </div>
          <BarChart3 className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('admin.aiUsage.kpiUniqueUsers')}
            </span>
            <p className="font-display text-2xl font-bold text-[#e2e8f0] tabular-nums">
              {stats.uniqueUsersCount}
            </p>
          </div>
          <Users className="w-5 h-5 text-[#00ff66] shrink-0" />
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-[#94a3b8] block mb-1">
              {t('admin.aiUsage.kpiCappedToday')}
            </span>
            <p className="font-display text-2xl font-bold text-amber-300 tabular-nums">
              {stats.cappedTodayCount}
            </p>
          </div>
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
        </div>
      </div>

      {/* Günlük AI Kullanım Trendi Grafiği */}
      {chronologicalTrend.length > 0 && (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#e2e8f0]">
                {t('admin.aiUsage.trendTitle')}
              </h3>
              <p className="text-[11px] text-[#94a3b8]">
                {t('admin.aiUsage.trendDesc', {
                  count: chronologicalTrend.length,
                })}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#94a3b8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#00ff66]" />
                {t('admin.aiUsage.legendTotalRequests')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#38bdf8]" />
                {t('admin.aiUsage.legendUniqueUsers')}
              </span>
            </div>
          </div>

          {(() => {
            const width = 640;
            const height = 190;
            const padLeft = 34;
            const padRight = 14;
            const padTop = 18;
            const padBottom = 30;
            const plotW = width - padLeft - padRight;
            const plotH = height - padTop - padBottom;
            const maxReq = Math.max(2, ...chronologicalTrend.map((d) => d.requests));
            const yMax = Math.ceil(maxReq * 1.2);
            const slotW = plotW / chronologicalTrend.length;
            const barW = Math.min(28, Math.max(10, slotW * 0.44));
            const selected =
              activeTrendIdx !== null ? chronologicalTrend[activeTrendIdx] : undefined;

            return (
              <>
                <div className="rounded-lg bg-[#121416] border border-white/[0.06] p-3">
                  <svg
                    viewBox={`0 0 ${width} ${height}`}
                    className="w-full h-44 overflow-visible select-none"
                    role="img"
                    aria-label={t('admin.aiUsage.trendChartAria')}
                  >
                    {[0, Math.round(yMax / 2), yMax].map((tick, idx) => {
                      const y = padTop + plotH - (tick / yMax) * plotH;
                      return (
                        <g key={idx}>
                          <line
                            x1={padLeft}
                            y1={y}
                            x2={width - padRight}
                            y2={y}
                            stroke="rgba(255,255,255,0.06)"
                          />
                          <text
                            x={padLeft - 6}
                            y={y + 3.5}
                            textAnchor="end"
                            className="fill-[#94a3b8] text-[10px] tabular-nums"
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {chronologicalTrend.map((day, idx) => {
                      const cx = padLeft + idx * slotW + slotW / 2;
                      const reqH = Math.max(3, (day.requests / yMax) * plotH);
                      const usrH = Math.max(3, (day.users / yMax) * plotH);
                      const isSelected = idx === activeTrendIdx;
                      const shortLabel = `${day.date.slice(8, 10)}.${day.date.slice(5, 7)}`;

                      return (
                        <g
                          key={day.date}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredTrendIdx(idx)}
                          onClick={() => setHoveredTrendIdx(idx)}
                        >
                          <rect
                            x={padLeft + idx * slotW}
                            y={padTop}
                            width={slotW}
                            height={plotH}
                            fill={isSelected ? 'rgba(255,255,255,0.03)' : 'transparent'}
                            rx={4}
                          />
                          <rect
                            x={cx - barW * 0.65}
                            y={padTop + plotH - reqH}
                            width={barW * 0.72}
                            height={reqH}
                            rx={3}
                            fill="#00ff66"
                            fillOpacity={isSelected ? 1 : 0.8}
                          />
                          <rect
                            x={cx + barW * 0.12}
                            y={padTop + plotH - usrH}
                            width={barW * 0.55}
                            height={usrH}
                            rx={3}
                            fill="#38bdf8"
                            fillOpacity={isSelected ? 1 : 0.82}
                          />
                          <text
                            x={cx}
                            y={height - 8}
                            textAnchor="middle"
                            className="fill-[#94a3b8] text-[10px] tabular-nums"
                          >
                            {shortLabel}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {selected && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs tabular-nums">
                    <span className="font-semibold text-[#e2e8f0]">
                      {selected.date}
                    </span>
                    <span className="text-[#94a3b8]">
                      <strong className="text-[#00ff66]">{selected.requests}</strong>{' '}
                      {t('admin.aiUsage.requestsWord')} ·{' '}
                      <strong className="text-[#38bdf8]">{selected.users}</strong>{' '}
                      {t('admin.aiUsage.membersWord')}
                    </span>
                  </div>
                )}
              </>
            );
          })()}

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 pt-1">
            {stats.dailyTotals.slice(0, 6).map((day) => (
              <div
                key={day.date}
                className="p-3 rounded-lg bg-[#121416] border border-white/[0.08]"
              >
                <span className="text-[11px] text-[#94a3b8] block tabular-nums">
                  {day.date}
                </span>
                <span className="text-base font-bold text-[#e2e8f0] tabular-nums">
                  {t('admin.aiUsage.requestsShort', { count: day.requests })}
                </span>
                <span className="text-[11px] text-[#00ff66] block tabular-nums">
                  {t('admin.aiUsage.membersShort', { count: day.users })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtre Çubuğu */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('admin.aiUsage.searchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
          />
        </div>

        <select
          aria-label={t('admin.aiUsage.filterDateAria')}
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="w-full sm:w-52 px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs sm:text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] cursor-pointer"
        >
          <option value="Tümü">{t('admin.aiUsage.allDatesOpt')}</option>
          {availableDates.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Detay Tablosu */}
      {loading ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
          {t('admin.aiUsage.loading')}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
          {t('admin.aiUsage.emptyLogs')}
        </div>
      ) : (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#121416] border-b border-white/[0.08] text-[#94a3b8]">
                  <th className="py-3 px-4 font-semibold">
                    {t('admin.aiUsage.colDate')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('admin.aiUsage.colMember')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('admin.aiUsage.colDailyUsage')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('admin.aiUsage.colStatus')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('admin.aiUsage.colUpdated')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredLogs.map((item) => {
                  const isCapped = item.count >= 20;
                  const pct = Math.min(100, Math.round((item.count / 20) * 100));
                  return (
                    <tr key={item.docPath} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 text-[#e2e8f0] font-medium tabular-nums">
                        {item.date}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-[#e2e8f0] block">
                          {userDisplayNames[item.userId] ||
                            t('admin.aiUsage.registeredMemberFallback')}
                        </span>
                        <span className="text-[11px] text-[#94a3b8] font-mono">
                          {item.userId.slice(0, 12)}...
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-[#e2e8f0] tabular-nums w-12">
                            {item.count} / 20
                          </span>
                          <div className="w-24 h-1.5 rounded-full bg-[#121416] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isCapped ? 'bg-amber-400' : 'bg-[#00ff66]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            isCapped
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                              : 'bg-[#00ff66]/10 text-[#00ff66] border border-[#00ff66]/30'
                          }`}
                        >
                          {isCapped
                            ? t('admin.aiUsage.statusCapped')
                            : t('admin.aiUsage.statusActive')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#94a3b8] tabular-nums">
                        {formatAdminTimestamp(
                          item.updatedAt,
                          locale,
                          t('admin.backup.justNow')
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
