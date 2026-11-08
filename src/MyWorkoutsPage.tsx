import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Clock,
  Calendar,
  Dumbbell,
  Plus,
  Trash2,
  AlertCircle,
  Send,
  Pencil,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';

export type RoutineStatus = 'taslak' | 'onay bekliyor' | 'yayında' | 'reddedildi';
type RoutineCategory = 'Isınma' | 'Kardiyo' | 'Kuvvet' | 'Esneklik';

export interface SharedRoutineDoc {
  id: string;
  userId: string;
  authorName: string;
  title: string;
  durationMin: number;
  targetDays: number;
  category: RoutineCategory;
  equipments: string[];
  steps: string[];
  status: RoutineStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: { seconds?: number };
  createdAt?: { seconds?: number };
}

interface MyWorkoutsPageProps {
  user: User;
  onGoToShareWorkout: () => void;
  onEditRoutine: (routine: SharedRoutineDoc) => void;
  onGoHome: () => void;
}

const STATUS_BADGE_CONFIG: Record<
  RoutineStatus,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  taslak: {
    label: 'Taslak',
    badgeClass: 'bg-slate-500/15 text-slate-300 border border-slate-500/35',
    dotClass: 'bg-slate-400',
  },
  'onay bekliyor': {
    label: 'Onay bekliyor',
    badgeClass: 'bg-amber-500/15 text-amber-300 border border-amber-500/35',
    dotClass: 'bg-amber-400',
  },
  yayında: {
    label: 'Yayında',
    badgeClass: 'bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/40',
    dotClass: 'bg-[#00ff66]',
  },
  reddedildi: {
    label: 'Reddedildi',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/35',
    dotClass: 'bg-red-400',
  },
};

const DEFAULT_REJECTION_REASON =
  'Hareket sıralaması ve set/dinlenme süreleri güvenlik standartlarına uygun olmadığı için revizyon gerektiriyor.';

export default function MyWorkoutsPage({
  user,
  onGoToShareWorkout,
  onEditRoutine,
  onGoHome,
}: MyWorkoutsPageProps) {
  const [routines, setRoutines] = useState<SharedRoutineDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [routineToDelete, setRoutineToDelete] =
    useState<SharedRoutineDoc | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const path = 'sharedRoutines';
    const q = query(collection(db, path), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: SharedRoutineDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<SharedRoutineDoc, 'id'>;
          list.push({
            id: docSnap.id,
            ...data,
          });
        });

        // En yeni eklenen antrenman üstte görünsün
        list.sort((a, b) => {
          const aSec = a.createdAt?.seconds ?? 0;
          const bSec = b.createdAt?.seconds ?? 0;
          return bSec - aSec;
        });

        setRoutines(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return () => unsubscribe();
  }, [user.uid]);

  const handleStatusChange = async (
    routine: SharedRoutineDoc,
    newStatus: RoutineStatus
  ) => {
    const docPath = `sharedRoutines/${routine.id}`;
    setUpdatingId(routine.id);
    try {
      const payload: Record<string, unknown> = {
        status: newStatus,
        updatedAt: serverTimestamp(),
      };

      if (newStatus === 'reddedildi') {
        payload.rejectionReason =
          routine.rejectionReason?.trim() || DEFAULT_REJECTION_REASON;
      }

      await updateDoc(doc(db, 'sharedRoutines', routine.id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!routineToDelete) return;
    const targetId = routineToDelete.id;
    const docPath = `sharedRoutines/${targetId}`;
    setIsDeleting(true);
    setUpdatingId(targetId);
    try {
      await deleteDoc(doc(db, 'sharedRoutines', targetId));
      setRoutines((prev) => prev.filter((item) => item.id !== targetId));
      setRoutineToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    } finally {
      setIsDeleting(false);
      setUpdatingId(null);
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[1000px] mx-auto px-6">
        {/* Üst Başlık */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              Akın Fitness Salonu · Kişisel Antrenman Arşivi
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              Antrenmanlarım
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Eklediğin tüm antrenman programlarını ve güncel onay durumlarını buradan takip edebilir, düzenleyebilir veya silebilirsin.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={onGoToShareWorkout}
              className="px-4 py-2.5 text-xs font-semibold bg-[#00ff66] text-[#121416] rounded-lg hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Antrenman paylaş</span>
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ana Sayfaya Dön
            </button>
          </div>
        </div>

        {/* Durum Rozeti Rehberi */}
        <div className="mb-6 flex flex-wrap items-center gap-3 text-xs text-[#94a3b8]">
          <span>Durum Rozetleri:</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-500/15 text-slate-300 border border-slate-500/35 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Taslak
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/35 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            Onay bekliyor
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/40 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00ff66]" />
            Yayında
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-500/15 text-red-400 border border-red-500/35 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
            Reddedildi
          </span>
        </div>

        {/* İçerik Alanı */}
        {loading ? (
          <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
            Antrenman programların yükleniyor...
          </div>
        ) : routines.length === 0 ? (
          /* Boş Durum: "Henüz antrenman paylaşmadınız." ve "Antrenman paylaş" bağlantısı */
          <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#121416] border border-white/[0.08] flex items-center justify-center mx-auto text-[#00ff66]">
              <Dumbbell className="w-6 h-6" />
            </div>
            <p className="text-base font-semibold text-[#e2e8f0]">
              Henüz antrenman paylaşmadınız.
            </p>
            <p className="text-xs text-[#94a3b8] max-w-md mx-auto">
              Kendi antrenman rotanı, kullandığın spor aletlerini ve uygulama adımlarını hemen oluşturup kaydedebilirsin.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onGoToShareWorkout}
                className="px-6 py-3 bg-[#00ff66] text-[#121416] font-semibold text-sm rounded-lg hover:bg-[#10b981] transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Antrenman paylaş</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {routines.map((routine) => {
              const badge =
                STATUS_BADGE_CONFIG[routine.status] || STATUS_BADGE_CONFIG.taslak;
              const isBusy = updatingId === routine.id;

              return (
                <article
                  key={routine.id}
                  className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4"
                >
                  {/* Üst Satır: Başlık, Kategori, Durum Rozeti, Düzenle ve Sil Butonları */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#94a3b8]">
                        <span className="text-[#00ff66] font-semibold">
                          {routine.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#94a3b8]" />
                          {routine.durationMin} dk
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-[#94a3b8]" />
                          Haftada {routine.targetDays} gün
                        </span>
                      </div>

                      <h2 className="text-xl font-bold text-[#e2e8f0]">
                        {routine.title}
                      </h2>
                    </div>

                    {/* Durum Rozeti + Düzenle + Sil */}
                    <div className="flex flex-wrap items-center gap-2.5 self-start">
                      <span
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold ${badge.badgeClass}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${badge.dotClass}`} />
                        <span>{badge.label}</span>
                      </span>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onEditRoutine(routine)}
                        className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Düzenle</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setRoutineToDelete(routine)}
                        className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#94a3b8] hover:text-red-400 hover:border-red-500/40 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Sil</span>
                      </button>
                    </div>
                  </div>

                  {/* Reddedildi ise hemen altında kırmızı ret gerekçesi kutusu */}
                  {routine.status === 'reddedildi' && (
                    <div
                      className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2.5"
                      role="alert"
                    >
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-red-400">
                          Ret gerekçesi:{' '}
                        </span>
                        <span>
                          {routine.rejectionReason?.trim() ||
                            DEFAULT_REJECTION_REASON}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Spor Aletleri / Ekipmanlar */}
                  <div>
                    <span className="block text-xs font-medium text-[#94a3b8] mb-2">
                      Kullanılan Spor Aletleri ({routine.equipments?.length || 0})
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {routine.equipments?.map((eq, i) => (
                        <span
                          key={i}
                          className="px-3 py-1 rounded-md bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
                        >
                          {eq}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Uygulama Adımları */}
                  <div>
                    <span className="block text-xs font-medium text-[#94a3b8] mb-2">
                      Uygulama Adımları ({routine.steps?.length || 0})
                    </span>
                    <ol className="space-y-1.5 text-sm text-[#e2e8f0]/90 list-decimal list-inside bg-[#121416] border border-white/[0.06] rounded-lg p-4">
                      {routine.steps?.map((st, i) => (
                        <li key={i} className="leading-relaxed">
                          {st}
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Alt Aksiyon ve Durum Simülasyon Çubuğu */}
                  <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {routine.status === 'taslak' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleStatusChange(routine, 'onay bekliyor')
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Onaya gönder</span>
                        </button>
                      )}
                    </div>

                    {/* Tüm 4 durumu (Taslak, Onay bekliyor, Yayında, Reddedildi) test edebilmek için hızlı durum değiştirici */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[#94a3b8] mr-1">Durumu Test Et:</span>
                      {(
                        [
                          'taslak',
                          'onay bekliyor',
                          'yayında',
                          'reddedildi',
                        ] as RoutineStatus[]
                      ).map((st) => {
                        const active = routine.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isBusy || active}
                            onClick={() => handleStatusChange(routine, st)}
                            className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-default ${
                              active
                                ? 'bg-white/15 text-[#e2e8f0] border-white/30'
                                : 'bg-[#121416] text-[#94a3b8] border-white/[0.08] hover:text-[#e2e8f0] hover:border-white/20'
                            }`}
                          >
                            {STATUS_BADGE_CONFIG[st].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Silme Onay Penceresi */}
      {routineToDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-routine-title"
        >
          <div className="bg-[#1a1d20] border border-white/[0.12] rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="delete-routine-title"
                    className="text-base font-bold text-[#e2e8f0]"
                  >
                    Antrenmanı Sil
                  </h3>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    {routineToDelete.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setRoutineToDelete(null)}
                className="p-1.5 text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#e2e8f0] leading-relaxed">
              Bu antrenmanı silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setRoutineToDelete(null)}
                className="px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-white/25 transition-colors cursor-pointer disabled:opacity-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 rounded-lg bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Siliniyor...' : 'Sil'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
