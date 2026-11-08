import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  ShieldCheck,
  Check,
  XCircle,
  Clock,
  Calendar,
  AlertCircle,
  Eye,
  X,
  User as UserIcon,
  Dumbbell,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { SharedRoutineDoc } from './MyWorkoutsPage';

interface AdminPanelPageProps {
  user: User;
  adminDisplayName?: string;
  onGoHome: () => void;
}

function formatTimestamp(ts?: { seconds?: number }): string {
  if (!ts?.seconds) return 'Az önce';
  try {
    return new Date(ts.seconds * 1000).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function AdminPanelPage({
  user,
  adminDisplayName,
  onGoHome,
}: AdminPanelPageProps) {
  const [routines, setRoutines] = useState<SharedRoutineDoc[]>([]);
  const [loading, setLoading] = useState(true);

  // Her antrenman için ret gerekçesi girişi ve hata mesajı
  const [rejectionInputs, setRejectionInputs] = useState<
    Record<string, string>
  >({});
  const [rejectionErrors, setRejectionErrors] = useState<
    Record<string, string>
  >({});

  // Önizleme penceresi için seçili antrenman
  const [previewRoutine, setPreviewRoutine] =
    useState<SharedRoutineDoc | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const resolvedAdminName = (
    adminDisplayName ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'Yönetici'
  ).slice(0, 100);

  useEffect(() => {
    const path = 'sharedRoutines';
    const unsubscribe = onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list: SharedRoutineDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<SharedRoutineDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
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

  // Onay kuyruğu: sadece durumu "onay bekliyor" olan antrenmanlar, EN ESKİSİ ÜSTTE (createdAt artan)
  const pendingQueue = useMemo(() => {
    return routines
      .filter((r) => r.status === 'onay bekliyor')
      .sort((a, b) => {
        const aSec = a.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER;
        const bSec = b.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER;
        return aSec - bSec;
      });
  }, [routines]);

  // Daha önce incelenmiş (yayında veya reddedildi) antrenmanlar: en son incelenen üstte
  const reviewedHistory = useMemo(() => {
    return routines
      .filter((r) => r.status === 'yayında' || r.status === 'reddedildi')
      .sort((a, b) => {
        const aSec = a.reviewedAt?.seconds ?? a.createdAt?.seconds ?? 0;
        const bSec = b.reviewedAt?.seconds ?? b.createdAt?.seconds ?? 0;
        return bSec - aSec;
      });
  }, [routines]);

  const handleApprove = async (routine: SharedRoutineDoc) => {
    const docPath = `sharedRoutines/${routine.id}`;
    setBusyId(routine.id);
    setRejectionErrors((prev) => ({ ...prev, [routine.id]: '' }));

    try {
      await updateDoc(doc(db, 'sharedRoutines', routine.id), {
        status: 'yayında',
        reviewedBy: resolvedAdminName,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (previewRoutine?.id === routine.id) {
        setPreviewRoutine(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (routine: SharedRoutineDoc) => {
    const rawReason = rejectionInputs[routine.id] || '';
    const trimmedReason = rawReason.trim().slice(0, 400);

    // Gerekçe yazılmadan reddedilemesin
    if (!trimmedReason) {
      setRejectionErrors((prev) => ({
        ...prev,
        [routine.id]: 'Reddetmek için lütfen bir ret gerekçesi yazın.',
      }));
      return;
    }

    setRejectionErrors((prev) => ({ ...prev, [routine.id]: '' }));
    const docPath = `sharedRoutines/${routine.id}`;
    setBusyId(routine.id);

    try {
      await updateDoc(doc(db, 'sharedRoutines', routine.id), {
        status: 'reddedildi',
        rejectionReason: trimmedReason,
        reviewedBy: resolvedAdminName,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRejectionInputs((prev) => ({ ...prev, [routine.id]: '' }));
      if (previewRoutine?.id === routine.id) {
        setPreviewRoutine(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[1100px] mx-auto px-6 space-y-10">
        {/* Üst Başlık */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>
                Akın Fitness Salonu · Yönetici Denetim Ekranı ({resolvedAdminName})
              </span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              Yönetici paneli
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Onay bekleyen antrenmanları en eskisinden başlayarak önizle, onayla veya gerekçe belirterek reddet.
            </p>
          </div>

          <button
            type="button"
            onClick={onGoHome}
            className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Ana Sayfaya Dön
          </button>
        </div>

        {/* 1. ONAY KUYRUĞU (Durumu "onay bekliyor" olanlar, en eskisi üstte) */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#e2e8f0] flex items-center gap-2.5">
                <span>Onay kuyruğu</span>
                <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold tabular-nums">
                  {pendingQueue.length} Bekleyen
                </span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-1">
                Durumu &ldquo;onay bekliyor&rdquo; olan antrenman programları gönderim sırasına göre (en eskisi en üstte) listelenir.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
              Onay kuyruğu yükleniyor...
            </div>
          ) : pendingQueue.length === 0 ? (
            <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center space-y-2">
              <Check className="w-7 h-7 text-[#00ff66] mx-auto" />
              <p className="text-sm font-semibold text-[#e2e8f0]">
                Onay kuyruğunda bekleyen antrenman bulunmuyor.
              </p>
              <p className="text-xs text-[#94a3b8]">
                Üyeler yeni bir antrenmanı onaya gönderdiğinde burada en eskisi üstte olacak şekilde listelenir.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {pendingQueue.map((routine, index) => {
                const isBusy = busyId === routine.id;
                const reasonError = rejectionErrors[routine.id];

                return (
                  <article
                    key={routine.id}
                    className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4"
                  >
                    {/* Üst Bilgiler ve Önizleme Butonu */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                          <span className="px-2 py-0.5 rounded bg-[#121416] border border-white/[0.1] text-[#00ff66] font-semibold tabular-nums">
                            Sıra #{index + 1} (En Eski)
                          </span>
                          <span>·</span>
                          <span className="text-[#00ff66] font-semibold">
                            {routine.category}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            {routine.durationMin} dk
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5" />
                            Haftada {routine.targetDays} gün
                          </span>
                          <span>·</span>
                          <span>Ekleyen: {routine.authorName}</span>
                          {routine.createdAt?.seconds && (
                            <>
                              <span>·</span>
                              <span className="tabular-nums">
                                Gönderim: {formatTimestamp(routine.createdAt)}
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="text-xl font-bold text-[#e2e8f0]">
                          {routine.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2.5 self-start">
                        <span className="px-3 py-1.5 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                          Onay bekliyor
                        </span>

                        <button
                          type="button"
                          onClick={() => setPreviewRoutine(routine)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.14] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Önizleme</span>
                        </button>
                      </div>
                    </div>

                    {/* Hızlı Kart İçi Önizleme Özeti */}
                    <div className="p-4 rounded-xl bg-[#121416] border border-white/[0.06] space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-[#94a3b8]">
                          Spor Aletleri:
                        </span>
                        {routine.equipments?.map((eq, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded bg-[#1a1d20] border border-white/[0.08] text-xs text-[#e2e8f0]"
                          >
                            {eq}
                          </span>
                        ))}
                      </div>

                      <div>
                        <span className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                          Uygulama Adımları ({routine.steps?.length || 0} Adım):
                        </span>
                        <ol className="list-decimal list-inside text-xs sm:text-sm text-[#e2e8f0]/90 space-y-1">
                          {routine.steps?.map((st, i) => (
                            <li key={i} className="leading-relaxed">
                              {st}
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    {/* Alt Karar Alanı: Ret Gerekçesi Girişi + Onayla & Reddet Butonları */}
                    <div className="pt-3 border-t border-white/[0.08] space-y-2">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="flex-1">
                          <input
                            type="text"
                            value={rejectionInputs[routine.id] ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRejectionInputs((prev) => ({
                                ...prev,
                                [routine.id]: val,
                              }));
                              if (val.trim() && rejectionErrors[routine.id]) {
                                setRejectionErrors((prev) => ({
                                  ...prev,
                                  [routine.id]: '',
                                }));
                              }
                            }}
                            placeholder="Reddetmek için ret gerekçesi yazın (zorunlu)..."
                            className={`w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border text-xs text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none ${
                              reasonError
                                ? 'border-red-400 focus:border-red-400'
                                : 'border-white/[0.1] focus:border-[#00ff66]'
                            }`}
                          />
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApprove(routine)}
                            className="px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Onayla</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReject(routine)}
                            className="px-4 py-2.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reddet</span>
                          </button>
                        </div>
                      </div>

                      {reasonError && (
                        <p
                          className="text-xs font-medium text-red-400 flex items-center gap-1.5"
                          role="alert"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{reasonError}</span>
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. SON KARARLAR (Kararı veren yöneticinin adı ve tarih kayıtları) */}
        {reviewedHistory.length > 0 && (
          <div className="pt-6 border-t border-white/[0.08] space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#e2e8f0]">
                Son Verilen Yönetici Kararları
              </h2>
              <p className="text-xs text-[#94a3b8]">
                Onaylanan veya reddedilen antrenmanlar, kararı veren yöneticinin adı ve karar tarihiyle birlikte kaydedilir.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviewedHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#1a1d20] border border-white/[0.08] flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs text-[#00ff66] font-semibold">
                        {item.category} · {item.durationMin} dk
                      </span>
                      <h3 className="text-sm font-bold text-[#e2e8f0] mt-0.5">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#94a3b8] mt-0.5">
                        Paylaşan: {item.authorName}
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 ${
                        item.status === 'yayında'
                          ? 'bg-emerald-500/15 text-[#00ff66] border border-[#00ff66]/40'
                          : 'bg-red-500/15 text-red-400 border border-red-500/35'
                      }`}
                    >
                      {item.status === 'yayında' ? 'Yayında' : 'Reddedildi'}
                    </span>
                  </div>

                  {item.status === 'reddedildi' && item.rejectionReason && (
                    <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/25 rounded-lg p-2.5">
                      <strong>Ret gerekçesi:</strong> {item.rejectionReason}
                    </p>
                  )}

                  <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
                    <span className="inline-flex items-center gap-1 text-[#e2e8f0]">
                      <UserIcon className="w-3 h-3 text-[#00ff66]" />
                      <span>
                        Kararı veren:{' '}
                        <strong>{item.reviewedBy || resolvedAdminName}</strong>
                      </span>
                    </span>
                    <span className="tabular-nums">
                      Tarih: {formatTimestamp(item.reviewedAt || item.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Detaylı Önizleme Modalı */}
      {previewRoutine && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewRoutine(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-preview-title"
        >
          <div
            className="bg-[#1a1d20] border border-white/[0.12] rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-white/[0.08] flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00ff66] mb-1">
                  <Dumbbell className="w-4 h-4" />
                  <span>Antrenman Önizlemesi · {previewRoutine.category}</span>
                </div>
                <h2
                  id="admin-preview-title"
                  className="text-xl font-bold text-[#e2e8f0]"
                >
                  {previewRoutine.title}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-1">
                  Paylaşan: {previewRoutine.authorName} · Süre:{' '}
                  {previewRoutine.durationMin} dk · Haftada{' '}
                  {previewRoutine.targetDays} gün
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPreviewRoutine(null)}
                className="p-2 rounded-lg bg-[#121416] border border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                aria-label="Önizlemeyi kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2">
                  Spor Aletleri ({previewRoutine.equipments?.length || 0})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {previewRoutine.equipments?.map((eq, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2">
                  Uygulama Adımları ({previewRoutine.steps?.length || 0})
                </h3>
                <ol className="space-y-2">
                  {previewRoutine.steps?.map((st, idx) => (
                    <li
                      key={idx}
                      className="p-3 rounded-lg bg-[#121416] border border-white/[0.08] text-sm text-[#e2e8f0] flex items-start gap-3"
                    >
                      <span className="w-6 h-6 rounded bg-[#00ff66]/15 border border-[#00ff66]/40 text-[#00ff66] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Önizleme İçinden Hızlı Karar */}
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
                <label
                  htmlFor="preview-reject-reason"
                  className="block text-xs font-medium text-[#e2e8f0]"
                >
                  Ret Gerekçesi (Reddetmek için zorunludur)
                </label>
                <input
                  id="preview-reject-reason"
                  type="text"
                  value={rejectionInputs[previewRoutine.id] ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRejectionInputs((prev) => ({
                      ...prev,
                      [previewRoutine.id]: val,
                    }));
                    if (val.trim() && rejectionErrors[previewRoutine.id]) {
                      setRejectionErrors((prev) => ({
                        ...prev,
                        [previewRoutine.id]: '',
                      }));
                    }
                  }}
                  placeholder="Reddetmek için gerekçe yazın..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                />
                {rejectionErrors[previewRoutine.id] && (
                  <p className="text-xs font-medium text-red-400" role="alert">
                    {rejectionErrors[previewRoutine.id]}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={busyId === previewRoutine.id}
                    onClick={() => handleApprove(previewRoutine)}
                    className="px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Onayla</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === previewRoutine.id}
                    onClick={() => handleReject(previewRoutine)}
                    className="px-4 py-2.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/35 text-xs font-semibold hover:bg-red-500/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reddet</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
