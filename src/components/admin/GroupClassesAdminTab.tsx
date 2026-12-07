import React, { useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { collection, query } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { db } from '../../firebase';
import { useFirestoreCollectionQuery } from '../../hooks/useFirestoreSubscriptionQuery';
import type {
  ClassBookingDoc,
  GroupClassCategory,
  GroupClassDoc,
  GymDayOfWeek,
  LevelType,
} from '../../types/fitness';
import { useGymClassesAndOccupancy } from '../../hooks/useGymClassesAndOccupancy';
import {
  deleteGroupClassAdmin,
  getOccupancyStatusMeta,
  markClassBookingAttended,
  saveGroupClassAdmin,
  saveGymOccupancyAdmin,
  seedDefaultGroupClasses,
} from '../../services/gymClassService';
import { getTurkeyDateStr } from '../../utils/membershipHelpers';

interface GroupClassesAdminTabProps {
  adminName: string;
}

const CATEGORIES: GroupClassCategory[] = [
  'Pilates',
  'Spinning',
  'HIIT',
  'Yoga',
  'Kuvvet',
  'Fonksiyonel',
];

const DAYS: GymDayOfWeek[] = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
];

const LEVELS: LevelType[] = ['Başlangıç', 'Orta', 'İleri'];

export default function GroupClassesAdminTab({ adminName }: GroupClassesAdminTabProps) {
  const { t } = useTranslation();

  const { occupancy, remoteClasses, classesLoading } = useGymClassesAndOccupancy(
    null,
    { includeInactive: true }
  );

  // Doluluk kontrol state
  const [occCount, setOccCount] = useState(occupancy.currentCount);
  const [occMax, setOccMax] = useState(occupancy.maxCapacity);
  const [occNote, setOccNote] = useState(occupancy.peakHoursNote || '');
  const [occBusy, setOccBusy] = useState(false);
  const [occMsg, setOccMsg] = useState('');

  useEffect(() => {
    setOccCount(occupancy.currentCount);
    setOccMax(occupancy.maxCapacity);
    setOccNote(occupancy.peakHoursNote || '');
  }, [occupancy.currentCount, occupancy.maxCapacity, occupancy.peakHoursNote]);

  // Ders formu state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GroupClassCategory>('Pilates');
  const [instructorName, setInstructorName] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<GymDayOfWeek>('Pazartesi');
  const [classDate, setClassDate] = useState(getTurkeyDateStr());
  const [startTime, setStartTime] = useState('18:30');
  const [durationMin, setDurationMin] = useState(50);
  const [studioRoom, setStudioRoom] = useState('Stüdyo A');
  const [level, setLevel] = useState<LevelType>('Orta');
  const [capacity, setCapacity] = useState(16);
  const [isActive, setIsActive] = useState(true);
  const [description, setDescription] = useState('');
  const [clsBusy, setClsBusy] = useState(false);
  const [clsMsg, setClsMsg] = useState('');
  const [clsErr, setClsErr] = useState('');

  // Seçili ders katılımcı yoklama state
  const [rosterClass, setRosterClass] = useState<GroupClassDoc | null>(null);
  const [rosterBusyUid, setRosterBusyUid] = useState<string | null>(null);

  const rosterPath = rosterClass
    ? `groupClasses/${rosterClass.id}/bookings`
    : 'groupClasses/none/bookings';
  const { data: rosterBookings } = useFirestoreCollectionQuery<ClassBookingDoc>({
    queryKey: ['adminClassRoster', rosterClass?.id ?? 'none'],
    firestorePath: rosterPath,
    enabled: Boolean(rosterClass),
    initialData: [],
    buildQuery: () =>
      query(collection(db, 'groupClasses', rosterClass!.id, 'bookings')),
    mapSnapshot: (snap) =>
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ClassBookingDoc, 'id'>),
      })),
  });

  const meta = getOccupancyStatusMeta(occCount, occMax);

  const handleSaveOccupancy = async (e: React.FormEvent) => {
    e.preventDefault();
    setOccBusy(true);
    setOccMsg('');
    try {
      await saveGymOccupancyAdmin({
        currentCount: occCount,
        maxCapacity: occMax,
        peakHoursNote: occNote,
        adminName,
      });
      setOccMsg(t('admin.classes.occupancySavedMsg'));
    } finally {
      setOccBusy(false);
    }
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setClsErr('');
    setClsMsg('');
    if (title.trim().length < 2 || instructorName.trim().length < 2) {
      setClsErr(t('admin.classes.minCharsErr'));
      return;
    }

    setClsBusy(true);
    try {
      const existing = editingId
        ? remoteClasses.find((c) => c.id === editingId)
        : undefined;
      await saveGroupClassAdmin({
        classId: editingId,
        title,
        category,
        instructorName,
        dayOfWeek,
        classDate,
        startTime,
        durationMin,
        studioRoom,
        level,
        capacity,
        enrolledCount: existing?.enrolledCount ?? 0,
        isActive,
        description,
      });
      setClsMsg(
        editingId
          ? t('admin.classes.classUpdatedMsg')
          : t('admin.classes.classAddedMsg')
      );
      setEditingId(undefined);
      setTitle('');
      setInstructorName('');
      setDescription('');
    } catch {
      setClsErr(t('admin.classes.classSaveErr'));
    } finally {
      setClsBusy(false);
    }
  };

  const handleEditSelect = (cls: GroupClassDoc) => {
    setEditingId(cls.id);
    setTitle(cls.title);
    setCategory(cls.category);
    setInstructorName(cls.instructorName);
    setDayOfWeek(cls.dayOfWeek);
    setClassDate(cls.classDate);
    setStartTime(cls.startTime);
    setDurationMin(cls.durationMin);
    setStudioRoom(cls.studioRoom);
    setLevel(cls.level);
    setCapacity(cls.capacity);
    setIsActive(cls.isActive);
    setDescription(cls.description || '');
    setClsMsg('');
    setClsErr('');
  };

  const handleSeedDefaults = async () => {
    setClsBusy(true);
    setClsErr('');
    setClsMsg('');
    try {
      const count = await seedDefaultGroupClasses();
      setClsMsg(t('admin.classes.defaultsLoadedMsg', { count }));
    } catch {
      setClsErr(t('admin.classes.defaultsLoadErr'));
    } finally {
      setClsBusy(false);
    }
  };

  const handleMarkAttended = async (booking: ClassBookingDoc) => {
    if (!rosterClass) return;
    setRosterBusyUid(booking.userId);
    try {
      await markClassBookingAttended({
        classId: rosterClass.id,
        classTitle: rosterClass.title,
        memberId: booking.userId,
        memberName: booking.memberName,
      });
    } finally {
      setRosterBusyUid(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Salon Doluluk Yönetimi */}
      <form
        onSubmit={(e) => void handleSaveOccupancy(e)}
        className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#e2e8f0] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#00ff66]" />
              {t('admin.classes.occupancyTitle')}
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('admin.classes.occupancyDesc')}
            </p>
          </div>
          <span
            className="text-sm font-bold tabular-nums px-3 py-1 rounded-lg bg-[#121416] border border-white/[0.08]"
            style={{ color: meta.accentColor }}
          >
            {t(`admin.classes.occupancyStatus.${meta.label}`, {
              defaultValue: meta.label,
            })}{' '}
            · %{meta.pct} ({occCount}/{occMax})
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94a3b8]">
              {t('admin.classes.currentInsideLabel')}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOccCount((c) => Math.max(0, c - 1))}
                className="w-10 h-10 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] font-bold hover:border-[#00ff66] cursor-pointer"
              >
                -1
              </button>
              <input
                type="number"
                min={0}
                max={occMax}
                value={occCount}
                onChange={(e) =>
                  setOccCount(Math.max(0, Math.min(occMax, Number(e.target.value) || 0)))
                }
                className="flex-1 bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0] text-center tabular-nums"
              />
              <button
                type="button"
                onClick={() => setOccCount((c) => Math.min(occMax, c + 1))}
                className="w-10 h-10 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] font-bold hover:border-[#00ff66] cursor-pointer"
              >
                +1
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94a3b8]">
              {t('admin.classes.maxCapacityLabel')}
            </label>
            <input
              type="number"
              min={10}
              max={500}
              value={occMax}
              onChange={(e) =>
                setOccMax(Math.max(10, Math.min(500, Number(e.target.value) || 80)))
              }
              className="w-full bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0] tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94a3b8]">
              {t('admin.classes.peakNoteLabel')}
            </label>
            <input
              type="text"
              maxLength={160}
              value={occNote}
              onChange={(e) => setOccNote(e.target.value)}
              placeholder={t('admin.classes.peakNotePlaceholder')}
              className="w-full bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {occMsg ? (
            <span className="text-xs text-[#00ff66]">{occMsg}</span>
          ) : (
            <span className="text-xs text-[#94a3b8]">
              {t('admin.classes.lastUpdatedBy', {
                name:
                  occupancy.updatedBy || t('admin.classes.systemFallback'),
              })}
            </span>
          )}
          <button
            type="submit"
            disabled={occBusy}
            className="min-h-[40px] px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#00e65c] cursor-pointer disabled:opacity-50"
          >
            {occBusy
              ? t('common.saving')
              : t('admin.classes.saveOccupancyBtn')}
          </button>
        </div>
      </form>

      {/* 2. Grup Dersi Ekle / Düzenle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSaveClass(e)}
          className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#00ff66]" />
              {editingId
                ? t('admin.classes.editClassTitle')
                : t('admin.classes.addClassTitle')}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(undefined);
                  setTitle('');
                  setInstructorName('');
                  setDescription('');
                }}
                className="text-xs text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
              >
                {t('common.cancel')}
              </button>
            )}
          </div>

          {clsErr && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {clsErr}
            </p>
          )}
          {clsMsg && (
            <p className="text-xs text-[#00ff66] bg-[#00ff66]/10 border border-[#00ff66]/25 rounded-lg px-3 py-2">
              {clsMsg}
            </p>
          )}

          <div className="space-y-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('admin.classes.titlePlaceholder')}
              className="w-full bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GroupClassCategory)}
                className="bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`admin.classes.categories.${c}`, { defaultValue: c })}
                  </option>
                ))}
              </select>

              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as LevelType)}
                className="bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {t(`common.levels.${lvl}`, { defaultValue: lvl })}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              required
              value={instructorName}
              onChange={(e) => setInstructorName(e.target.value)}
              placeholder={t('admin.classes.instructorPlaceholder')}
              className="w-full bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value as GymDayOfWeek)}
                className="bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {t(`admin.classes.days.${d}`, { defaultValue: d })}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={classDate}
                onChange={(e) => setClassDate(e.target.value)}
                className="bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
              />
              <input
                type="number"
                min={15}
                max={180}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value) || 45)}
                placeholder={t('admin.classes.durationPlaceholder')}
                className="bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
              />
              <input
                type="number"
                min={1}
                max={60}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value) || 15)}
                placeholder={t('admin.classes.capacityPlaceholder')}
                className="bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
              />
            </div>

            <input
              type="text"
              required
              value={studioRoom}
              onChange={(e) => setStudioRoom(e.target.value)}
              placeholder={t('admin.classes.studioPlaceholder')}
              className="w-full bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
            />

            <textarea
              rows={2}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('admin.classes.descPlaceholder')}
              className="w-full bg-[#121416] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-[#e2e8f0]"
            />

            <label className="flex items-center gap-2 text-xs text-[#e2e8f0] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#00ff66]"
              />
              <span>{t('admin.classes.activeClassCheckbox')}</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={clsBusy}
            className="w-full min-h-[42px] rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#00e65c] cursor-pointer disabled:opacity-50"
          >
            {clsBusy
              ? t('common.saving')
              : editingId
              ? t('admin.classes.updateClassBtn')
              : t('admin.classes.publishClassBtn')}
          </button>
        </form>

        {/* Mevcut Grup Dersleri Listesi + Yoklama */}
        <div className="lg:col-span-7 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#00ff66]" />
              {t('admin.classes.publishedClassesTitle', {
                count: remoteClasses.length,
              })}
            </h3>
            <button
              type="button"
              disabled={clsBusy}
              onClick={() => void handleSeedDefaults()}
              className="px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs font-semibold text-[#00ff66] hover:border-[#00ff66] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('admin.classes.seedDefaultsBtn')}</span>
            </button>
          </div>

          {classesLoading ? (
            <p className="text-xs text-[#94a3b8]">
              {t('admin.classes.loadingClasses')}
            </p>
          ) : remoteClasses.length === 0 ? (
            <p className="text-xs text-[#94a3b8] py-4">
              {t('admin.classes.emptyClasses')}
            </p>
          ) : (
            <div className="space-y-3">
              {remoteClasses.map((cls) => (
                <div
                  key={cls.id}
                  className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#e2e8f0]">
                          {cls.title}
                        </span>
                        {!cls.isActive && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-[#94a3b8]">
                            {t('admin.classes.inactiveBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#94a3b8] mt-0.5">
                        {t(`admin.classes.days.${cls.dayOfWeek}`, {
                          defaultValue: cls.dayOfWeek,
                        })}{' '}
                        ({cls.classDate}) · {cls.startTime} · {cls.instructorName} ·{' '}
                        {cls.studioRoom}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#00ff66] tabular-nums">
                      {t('admin.classes.enrolledOfCapacity', {
                        enrolled: cls.enrolledCount,
                        capacity: cls.capacity,
                      })}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setRosterClass(rosterClass?.id === cls.id ? null : cls)
                      }
                      className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs font-semibold text-[#e2e8f0] hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5 text-[#00ff66]" />
                      <span>
                        {rosterClass?.id === cls.id
                          ? t('admin.classes.hideRoster')
                          : t('admin.classes.rosterBtn')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditSelect(cls)}
                      className="px-3 py-1.5 rounded-lg border border-white/[0.1] text-xs font-medium text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteGroupClassAdmin(cls.id)}
                      className="px-3 py-1.5 rounded-lg border border-red-500/25 text-xs font-medium text-red-400 hover:bg-red-500/10 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('common.delete')}</span>
                    </button>
                  </div>

                  {rosterClass?.id === cls.id && (
                    <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2">
                      <p className="text-xs font-semibold text-[#e2e8f0]">
                        {t('admin.classes.rosterTitle', {
                          count: rosterBookings.length,
                        })}
                      </p>
                      {rosterBookings.length === 0 ? (
                        <p className="text-xs text-[#94a3b8]">
                          {t('admin.classes.emptyRoster')}
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {rosterBookings.map((bk) => (
                            <div
                              key={bk.userId}
                              className="flex items-center justify-between gap-2 bg-[#1a1d20] border border-white/[0.06] rounded-lg px-3 py-2"
                            >
                              <span className="text-xs font-medium text-[#e2e8f0]">
                                {bk.memberName}
                              </span>
                              {bk.status === 'katıldı' ? (
                                <span className="text-[11px] font-semibold text-[#00ff66] inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {t('admin.classes.attendedStatus')}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={rosterBusyUid === bk.userId}
                                  onClick={() => void handleMarkAttended(bk)}
                                  className="px-2.5 py-1 rounded bg-[#00ff66] text-[#121416] text-[11px] font-bold hover:bg-[#00e65c] cursor-pointer disabled:opacity-50"
                                >
                                  {rosterBusyUid === bk.userId
                                    ? t('common.processing')
                                    : t('admin.classes.markAttendedBtn')}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
