import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BellOff,
  BellRing,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Dumbbell,
  MapPin,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { useOptionalGymStatus } from './contexts/GymStatusContext';
import type { GroupClassCategory, GroupClassDoc, GymDayOfWeek } from './types/fitness';
import { useGymClassesAndOccupancy } from './hooks/useGymClassesAndOccupancy';
import OccupancyGaugeCard from './components/gym/OccupancyGaugeCard';
import { formatTurkishDate } from './utils/membershipHelpers';
import {
  buildGroupClassIcs,
  buildGroupClassesScheduleIcs,
  downloadIcsFile,
  sanitizeIcsFilename,
} from './utils/icsCalendar';
import { notifyToast } from './utils/toast';

const CATEGORIES: Array<'Tümü' | GroupClassCategory> = [
  'Tümü',
  'Pilates',
  'Spinning',
  'HIIT',
  'Yoga',
  'Kuvvet',
  'Fonksiyonel',
];

const DAYS_ORDER: Array<'Tümü' | GymDayOfWeek> = [
  'Tümü',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
];

export default function ClassesPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const gymStatus = useOptionalGymStatus();
  const pushData = gymStatus?.pushData;
  const {
    occupancy,
    classes,
    isPreviewMode,
    classesLoading,
    myBookings,
    bookingByClassId,
    busyClassId,
    actionError,
    handleEnroll,
    handleCancelBooking,
  } = useGymClassesAndOccupancy(currentUser);

  const [selectedCategory, setSelectedCategory] = useState<'Tümü' | GroupClassCategory>('Tümü');
  const [selectedDay, setSelectedDay] = useState<'Tümü' | GymDayOfWeek>('Tümü');
  const [statusMessage, setStatusMessage] = useState('');

  const enrolledClassesList = useMemo(
    () => classes.filter((c) => bookingByClassId.has(c.id) || bookingByClassId.has(c.classId)),
    [classes, bookingByClassId]
  );

  const filteredClasses = useMemo(() => {
    return classes.filter((item) => {
      if (selectedCategory !== 'Tümü' && item.category !== selectedCategory) return false;
      if (selectedDay !== 'Tümü' && item.dayOfWeek !== selectedDay) return false;
      return true;
    });
  }, [classes, selectedCategory, selectedDay]);

  const onExportScheduleIcs = () => {
    const ics = buildGroupClassesScheduleIcs(
      filteredClasses,
      t('classes.icsScheduleCalName')
    );
    if (!ics) return;
    downloadIcsFile(sanitizeIcsFilename('akin-fitness-ders-programi'), ics);
    notifyToast.success(t('calendar.icsScheduleDownloaded'));
  };

  const onExportEnrolledIcs = () => {
    const ics = buildGroupClassesScheduleIcs(
      enrolledClassesList,
      t('classes.icsEnrolledCalName')
    );
    if (!ics) return;
    downloadIcsFile(sanitizeIcsFilename('akin-fitness-kayitli-derslerim'), ics);
    notifyToast.success(t('calendar.icsEnrolledDownloaded'));
  };

  const onTogglePushReminder = async () => {
    if (!pushData) return;
    if (!currentUser) {
      navigate('/giris');
      return;
    }
    if (pushData.isPushActive) {
      await pushData.disablePushNotifications();
      notifyToast.info(t('notifications.pushDisabledToast'));
      return;
    }
    const res = await pushData.enablePushNotifications();
    if (res.ok) {
      notifyToast.success(t('notifications.pushEnabledToast'));
    } else if (res.permission === 'denied') {
      notifyToast.error(t('notifications.pushDeniedToast'));
    }
  };

  const onBookClick = async (cls: GroupClassDoc) => {
    setStatusMessage('');
    if (!currentUser) {
      navigate('/giris');
      return;
    }
    const ok = await handleEnroll(cls);
    if (ok) {
      setStatusMessage(t('classes.enrolledSuccess', { title: cls.title }));
    }
  };

  const onCancelClick = async (cls: GroupClassDoc) => {
    setStatusMessage('');
    const ok = await handleCancelBooking(cls);
    if (ok) {
      setStatusMessage(t('classes.canceledSuccess', { title: cls.title }));
    }
  };

  return (
    <section className="py-10 sm:py-16 lg:py-20 flex-1">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Başlık */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5 inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{t('classes.eyebrow')}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('classes.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1 max-w-2xl">
              {t('classes.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filteredClasses.length > 0 && (
              <button
                type="button"
                onClick={onExportScheduleIcs}
                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#1a1d20] text-cyan-300 border border-cyan-400/35 rounded-lg hover:border-cyan-300 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <CalendarPlus className="w-4 h-4 shrink-0" />
                <span>{t('calendar.exportScheduleBtn')}</span>
              </button>
            )}
            {pushData && pushData.isSupported && pushData.permission !== 'denied' && (
              <button
                type="button"
                disabled={pushData.subscribing}
                onClick={() => void onTogglePushReminder()}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 disabled:opacity-50 ${
                  pushData.isPushActive
                    ? 'bg-[#00ff66]/15 text-[#00ff66] border-[#00ff66]/45'
                    : 'bg-[#1a1d20] text-[#e2e8f0] border-white/[0.12] hover:border-[#00ff66]/50'
                }`}
              >
                {pushData.isPushActive ? (
                  <BellRing className="w-4 h-4 shrink-0" />
                ) : (
                  <BellOff className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                )}
                <span>
                  {pushData.isPushActive
                    ? t('classes.pushReminderActiveBtn')
                    : t('classes.pushReminderEnableBtn')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/uyelik')}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#00ff66]/10 text-[#00ff66] border border-[#00ff66]/35 rounded-lg hover:bg-[#00ff66]/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('classes.membershipQrBtn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('common.backHome')}
            </button>
          </div>
        </div>

        {/* Canlı Doluluk Göstergesi */}
        <OccupancyGaugeCard occupancy={occupancy} variant="full" />

        {/* Bildirim / Hata Bannerları */}
        {actionError && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-xl px-4 py-3 text-sm">
            {actionError}
          </div>
        )}
        {statusMessage && (
          <div className="bg-[#00ff66]/10 border border-[#00ff66]/30 text-[#00ff66] rounded-xl px-4 py-3 text-sm">
            {statusMessage}
          </div>
        )}

        {isPreviewMode && (
          <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-3 text-xs text-amber-200">
            {t('classes.previewBanner')}
          </div>
        )}

        {/* Üyenin Kayıtlı Olduğu Dersler */}
        {currentUser && myBookings.length > 0 && (
          <div className="bg-[#1a1d20] border border-[#00ff66]/25 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#00ff66]" />
                {t('classes.myBookingsTitle', { count: myBookings.length })}
              </h2>
              {enrolledClassesList.length > 0 && (
                <button
                  type="button"
                  onClick={onExportEnrolledIcs}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#121416] border border-cyan-400/35 text-xs font-semibold text-cyan-300 hover:border-cyan-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>{t('calendar.exportEnrolledBtn')}</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {myBookings.map((bk) => {
                const matchedClass = classes.find((c) => c.id === bk.classId);
                return (
                  <div
                    key={bk.classId}
                    className="bg-[#121416] border border-white/[0.08] rounded-xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#e2e8f0] truncate">
                        {bk.classTitle}
                      </p>
                      <p className="text-xs text-[#94a3b8] mt-0.5">
                        {matchedClass
                          ? `${t(`admin.classes.days.${matchedClass.dayOfWeek}`, {
                              defaultValue: matchedClass.dayOfWeek,
                            })} · ${matchedClass.startTime} · ${matchedClass.studioRoom}`
                          : bk.status === 'katıldı'
                          ? t('classes.attendedLabel')
                          : t('classes.bookedActiveLabel')}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                        bk.status === 'katıldı'
                          ? 'bg-[#00ff66]/15 text-[#00ff66]'
                          : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {bk.status === 'katıldı'
                        ? t('classes.statusAttended')
                        : t('classes.statusBooked')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Kategori ve Gün Filtreleri */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                    : 'bg-[#1a1d20] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0]'
                }`}
              >
                {cat === 'Tümü'
                  ? t('common.all')
                  : t(`admin.classes.categories.${cat}`, { defaultValue: cat })}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {DAYS_ORDER.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedDay === day
                    ? 'bg-white/15 text-[#e2e8f0] border-white/30'
                    : 'bg-[#121416] text-[#94a3b8] border-white/[0.06] hover:text-[#e2e8f0]'
                }`}
              >
                {day === 'Tümü'
                  ? t('common.all')
                  : t(`admin.classes.days.${day}`, { defaultValue: day })}
              </button>
            ))}
          </div>
        </div>

        {/* Grup Dersi Kartları */}
        {classesLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 bg-[#1a1d20] border border-white/[0.06] rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center space-y-2">
            <Dumbbell className="w-8 h-8 text-[#94a3b8] mx-auto" />
            <p className="text-sm font-semibold text-[#e2e8f0]">
              {t('classes.emptyTitle')}
            </p>
            <p className="text-xs text-[#94a3b8]">
              {t('classes.emptyDesc')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredClasses.map((cls) => {
              const booking = bookingByClassId.get(cls.id);
              const isEnrolled = Boolean(booking);
              const isAttended = booking?.status === 'katıldı';
              const remaining = Math.max(0, cls.capacity - cls.enrolledCount);
              const isFull = remaining === 0;
              const fillPct = Math.min(
                100,
                Math.round((cls.enrolledCount / Math.max(1, cls.capacity)) * 100)
              );
              const isBusy = busyClassId === cls.id;

              return (
                <article
                  key={cls.id}
                  className={`bg-[#1a1d20] border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                    isEnrolled
                      ? 'border-[#00ff66]/45'
                      : 'border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#00ff66]">
                        {t(`admin.classes.categories.${cls.category}`, {
                          defaultValue: cls.category,
                        })}{' '}
                        ·{' '}
                        {t(`common.levels.${cls.level}`, {
                          defaultValue: cls.level,
                        })}
                      </span>
                      <span className="text-[#94a3b8] tabular-nums">
                        {cls.durationMin} {t('classes.minutesUnit')}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-lg font-bold text-[#e2e8f0] leading-snug">
                        {cls.title}
                      </h3>
                      <p className="text-xs text-[#94a3b8] mt-1">
                        {t('classes.instructor')}: <span className="text-[#e2e8f0] font-medium">{cls.instructorName}</span>
                      </p>
                    </div>

                    {cls.description && (
                      <p className="text-xs text-[#94a3b8] leading-relaxed">
                        {cls.description}
                      </p>
                    )}

                    <div className="space-y-1.5 text-xs text-[#94a3b8] pt-1 border-t border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
                        <span>
                          {t(`admin.classes.days.${cls.dayOfWeek}`, {
                            defaultValue: cls.dayOfWeek,
                          })}{' '}
                          ({formatTurkishDate(cls.classDate, locale)})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
                        <span className="tabular-nums">{t('classes.timePrefix')}: {cls.startTime} TRT</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
                        <span>{cls.studioRoom}</span>
                      </div>
                    </div>

                    {/* Kontenjan Çubuğu */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#94a3b8] inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {t('classes.capacity')}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            isFull
                              ? 'text-amber-400'
                              : remaining <= 3
                              ? 'text-amber-300'
                              : 'text-[#00ff66]'
                          }`}
                        >
                          {t('classes.peopleCount', {
                            enrolled: cls.enrolledCount,
                            capacity: cls.capacity,
                          })}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#121416] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${fillPct}%`,
                            backgroundColor: isFull ? '#f59e0b' : '#00ff66',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Aksiyon Butonu */}
                  <div className="pt-2 flex items-center gap-2">
                    <div className="flex-1">
                      {isAttended ? (
                        <div className="w-full min-h-[40px] rounded-lg bg-[#00ff66]/15 border border-[#00ff66]/35 text-[#00ff66] text-xs font-bold flex items-center justify-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{t('classes.attendedConfirm')}</span>
                        </div>
                      ) : isEnrolled ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void onCancelClick(cls)}
                          className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold hover:bg-red-500/20 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>
                            {isBusy ? t('classes.canceling') : t('classes.cancelBooking')}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy || isFull || isPreviewMode}
                          onClick={() => void onBookClick(cls)}
                          className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#00e65c] transition-colors cursor-pointer disabled:bg-white/[0.08] disabled:text-[#94a3b8] disabled:cursor-not-allowed"
                        >
                          {!currentUser
                            ? t('classes.loginToBook')
                            : isPreviewMode
                            ? t('classes.previewLesson')
                            : isFull
                            ? t('classes.fullCapacity')
                            : isBusy
                            ? t('classes.bookingBusy')
                            : t('classes.enrollBtn')}
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const ics = buildGroupClassIcs(cls);
                        if (!ics) return;
                        downloadIcsFile(
                          sanitizeIcsFilename(`akin-ders-${cls.title}`),
                          ics
                        );
                        notifyToast.success(t('calendar.icsDownloaded'));
                      }}
                      title={t('calendar.addToCalendarBtn')}
                      aria-label={`${cls.title} — ${t('calendar.addToCalendarBtn')}`}
                      className="min-w-[40px] min-h-[40px] px-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-cyan-300 hover:border-cyan-300/60 transition-colors inline-flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <CalendarPlus className="w-4 h-4" />
                      <span className="hidden xl:inline">.ics</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
