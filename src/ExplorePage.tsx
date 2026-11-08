import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Search,
  Flame,
  HeartPulse,
  Dumbbell,
  Sparkles,
  Clock,
  Heart,
  User as UserIcon,
  Calendar,
  ArrowLeft,
  Layers,
  X,
  AlertCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { SharedRoutineDoc } from './MyWorkoutsPage';

type RoutineCategory = 'Isınma' | 'Kardiyo' | 'Kuvvet' | 'Esneklik';
type CategoryFilter = 'Tümü' | RoutineCategory;
type SortOption = 'newest' | 'most-liked' | 'shortest-duration';

export interface ExploreRoutineDoc extends SharedRoutineDoc {
  likesCount?: number;
}

interface ExplorePageProps {
  currentUser: User | null;
  onGoHome: () => void;
  onGoToShareWorkout: () => void;
  onGoToLogin?: () => void;
}

const CATEGORY_CHIPS: {
  id: CategoryFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Tümü', label: 'Tümü', icon: Layers },
  { id: 'Isınma', label: 'Isınma', icon: Flame },
  { id: 'Kardiyo', label: 'Kardiyo', icon: HeartPulse },
  { id: 'Kuvvet', label: 'Kuvvet', icon: Dumbbell },
  { id: 'Esneklik', label: 'Esneklik', icon: Sparkles },
];

const CATEGORY_ICON_MAP: Record<
  RoutineCategory,
  React.ComponentType<{ className?: string }>
> = {
  Isınma: Flame,
  Kardiyo: HeartPulse,
  Kuvvet: Dumbbell,
  Esneklik: Sparkles,
};

/**
 * Paylaşan adını gizlilik kurallarına uygun olarak ("Ayşe K." formatında) döndürür.
 * E-posta adresi veya @ uzantısı kesinlikle gösterilmez.
 */
export function formatPrivacyAuthorName(rawName?: string): string {
  if (!rawName) return 'Üye';

  const withoutDomain = rawName.split('@')[0] || '';
  const cleaned = withoutDomain
    .replace(/[._\-0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'Üye';

  const parts = cleaned.split(' ').filter(Boolean);
  const capitalize = (word: string) =>
    word.charAt(0).toLocaleUpperCase('tr-TR') +
    word.slice(1).toLocaleLowerCase('tr-TR');

  if (parts.length >= 2) {
    const firstName = capitalize(parts[0]);
    const lastInitial = parts[parts.length - 1]
      .charAt(0)
      .toLocaleUpperCase('tr-TR');
    return `${firstName} ${lastInitial}.`;
  }

  return capitalize(parts[0]);
}

export default function ExplorePage({
  currentUser,
  onGoHome,
  onGoToShareWorkout,
  onGoToLogin,
}: ExplorePageProps) {
  const [routines, setRoutines] = useState<ExploreRoutineDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [likedRoutineIds, setLikedRoutineIds] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('Tümü');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [selectedRoutine, setSelectedRoutine] =
    useState<ExploreRoutineDoc | null>(null);
  const [likingId, setLikingId] = useState<string | null>(null);

  // Giriş yapmamış kullanıcı kalbe tıkladığında gösterilecek uyarı mesajı
  const [loginPromptRoutineId, setLoginPromptRoutineId] = useState<
    string | null
  >(null);
  const [globalLoginWarning, setGlobalLoginWarning] = useState('');

  // 1. Sadece durumu "yayında" olan antrenmanları gerçek zamanlı çek
  useEffect(() => {
    const path = 'sharedRoutines';
    const q = query(collection(db, path), where('status', '==', 'yayında'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ExploreRoutineDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<ExploreRoutineDoc, 'id'>;
          if (data.status === 'yayında') {
            list.push({
              id: docSnap.id,
              ...data,
              likesCount:
                typeof data.likesCount === 'number' ? data.likesCount : 0,
            });
          }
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
  }, []);

  // 2. Giriş yapmış kullanıcının beğendiği antrenmanları gerçek zamanlı dinle
  useEffect(() => {
    if (!currentUser) {
      setLikedRoutineIds([]);
      return;
    }

    setLoginPromptRoutineId(null);
    setGlobalLoginWarning('');

    const likesPath = `users/${currentUser.uid}/likedRoutines`;
    const q = query(
      collection(db, likesPath),
      where('userId', '==', currentUser.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const ids: string[] = [];
        snapshot.forEach((docSnap) => {
          ids.push(docSnap.id);
        });
        setLikedRoutineIds(ids);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, likesPath);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  // Seçili detay kartı güncellenirse senkronize tut
  useEffect(() => {
    setSelectedRoutine((prev) => {
      if (!prev) return null;
      const updated = routines.find((r) => r.id === prev.id);
      return updated ?? prev;
    });
  }, [routines]);

  // Arama, Kategori ve Sıralama filtreleri
  const filteredAndSortedRoutines = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr-TR');

    const filtered = routines.filter((item) => {
      if (selectedCategory !== 'Tümü' && item.category !== selectedCategory) {
        return false;
      }

      if (normalizedQuery) {
        const titleMatch = item.title
          .toLocaleLowerCase('tr-TR')
          .includes(normalizedQuery);
        const equipmentMatch = item.equipments?.some((eq) =>
          eq.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
        );
        return titleMatch || Boolean(equipmentMatch);
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'most-liked') {
        const aLikes = a.likesCount ?? 0;
        const bLikes = b.likesCount ?? 0;
        if (bLikes !== aLikes) return bLikes - aLikes;
      } else if (sortBy === 'shortest-duration') {
        if (a.durationMin !== b.durationMin) {
          return a.durationMin - b.durationMin;
        }
      }

      const aSec = a.createdAt?.seconds ?? 0;
      const bSec = b.createdAt?.seconds ?? 0;
      return bSec - aSec;
    });
  }, [routines, searchQuery, selectedCategory, sortBy]);

  // Kalp (Beğeni) aç / kapat: bir kullanıcı bir antrenmanı bir kez beğenebilir, tekrar basınca geri alır
  const handleToggleLike = async (
    e: React.MouseEvent,
    routine: ExploreRoutineDoc
  ) => {
    e.stopPropagation();

    // Giriş yapmamışsa: "Beğenmek için giriş yapın."
    if (!currentUser) {
      setLoginPromptRoutineId(routine.id);
      setGlobalLoginWarning('Beğenmek için giriş yapın.');
      return;
    }

    if (likingId === routine.id) return;

    const isAlreadyLiked = likedRoutineIds.includes(routine.id);
    const currentLikes = routine.likesCount ?? 0;
    const nextLikes = isAlreadyLiked
      ? Math.max(0, currentLikes - 1)
      : currentLikes + 1;

    // Sayfa yenilenmeden anında (optimistic) güncelle
    setLikedRoutineIds((prev) =>
      isAlreadyLiked
        ? prev.filter((id) => id !== routine.id)
        : [...prev, routine.id]
    );
    setRoutines((prev) =>
      prev.map((item) =>
        item.id === routine.id ? { ...item, likesCount: nextLikes } : item
      )
    );

    setLikingId(routine.id);
    const routineRef = doc(db, 'sharedRoutines', routine.id);
    const likeRef = doc(
      db,
      'users',
      currentUser.uid,
      'likedRoutines',
      routine.id
    );

    try {
      const batch = writeBatch(db);
      if (isAlreadyLiked) {
        batch.delete(likeRef);
      } else {
        batch.set(likeRef, {
          userId: currentUser.uid,
          routineId: routine.id,
          createdAt: serverTimestamp(),
        });
      }
      batch.update(routineRef, {
        likesCount: nextLikes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `sharedRoutines/${routine.id}`
      );
    } finally {
      setLikingId(null);
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Üst Başlık */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              Akın Fitness Salonu · Topluluk Antrenman Kütüphanesi
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              Keşfet
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Onaylanarak yayına alınmış antrenman programlarını incele, spor aletlerine göre ara ve beğendiğin programları destekle.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={onGoHome}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ana Sayfaya Dön
            </button>
          </div>
        </div>

        {/* Giriş yapmamış kullanıcı kalbe bastığında üst uyarı kutusu */}
        {globalLoginWarning && !currentUser && (
          <div
            className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-300"
            role="alert"
          >
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{globalLoginWarning}</span>
            </div>
            <div className="flex items-center gap-2">
              {onGoToLogin && (
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="px-3.5 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] font-semibold hover:bg-[#10b981] transition-colors cursor-pointer"
                >
                  Giriş yap
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setGlobalLoginWarning('');
                  setLoginPromptRoutineId(null);
                }}
                className="p-1 text-amber-300 hover:text-white cursor-pointer"
                aria-label="Uyarıyı kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Arama ve Sıralama Çubuğu */}
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 mb-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Arama: Antrenman adına veya spor aletine göre */}
            <div className="md:col-span-8 relative">
              <Search className="w-4 h-4 text-[#94a3b8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Antrenman adına veya spor aletine göre ara (Örn: Kablo İstasyonu, Koşu Bandı...)"
                className="w-full pl-11 pr-10 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/55 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                  aria-label="Aramayı temizle"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Sıralama: En yeni, En çok beğenilen, En kısa süre */}
            <div className="md:col-span-4 flex items-center gap-2.5">
              <label
                htmlFor="explore-sort"
                className="text-xs font-medium text-[#94a3b8] whitespace-nowrap shrink-0"
              >
                Sıralama:
              </label>
              <select
                id="explore-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full px-3.5 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] cursor-pointer"
              >
                <option value="newest">En yeni</option>
                <option value="most-liked">En çok beğenilen</option>
                <option value="shortest-duration">En kısa süre</option>
              </select>
            </div>
          </div>

          {/* Kategori Çipleri: Tümü, Isınma, Kardiyo, Kuvvet, Esneklik */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {CATEGORY_CHIPS.map((chip) => {
              const Icon = chip.icon;
              const isSelected = selectedCategory === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSelectedCategory(chip.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                      : 'bg-[#121416] text-[#94a3b8] border-white/[0.1] hover:border-white/25 hover:text-[#e2e8f0]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Kart Listesi */}
        {loading ? (
          <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-12 text-center text-sm text-[#94a3b8]">
            Yayındaki antrenman programları yükleniyor...
          </div>
        ) : filteredAndSortedRoutines.length === 0 ? (
          <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
            <Dumbbell className="w-8 h-8 text-[#00ff66] mx-auto" />
            <p className="text-base font-semibold text-[#e2e8f0]">
              {routines.length === 0
                ? 'Henüz yayında olan bir antrenman programı bulunmuyor.'
                : 'Arama ve filtre kriterlerine uygun antrenman bulunamadı.'}
            </p>
            <p className="text-xs text-[#94a3b8] max-w-md mx-auto">
              {routines.length === 0
                ? 'Yeni bir antrenman paylaşabilir veya Antrenmanlarım sayfasından mevcut antrenmanının durumunu "Yayında" olarak güncelleyebilirsin.'
                : 'Farklı bir spor aleti adı yazmayı veya kategori filtresini "Tümü" olarak değiştirmeyi deneyebilirsin.'}
            </p>
            {routines.length === 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onGoToShareWorkout}
                  className="px-5 py-2.5 bg-[#00ff66] text-[#121416] font-semibold text-xs rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer"
                >
                  Antrenman paylaş
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAndSortedRoutines.map((routine) => {
              const CategoryIcon =
                CATEGORY_ICON_MAP[routine.category] || Dumbbell;
              const formattedAuthor = formatPrivacyAuthorName(
                routine.authorName
              );
              const likes = routine.likesCount ?? 0;
              const isLiked = likedRoutineIds.includes(routine.id);
              const showCardLoginNotice =
                !currentUser && loginPromptRoutineId === routine.id;

              return (
                <div
                  key={routine.id}
                  onClick={() => setSelectedRoutine(routine)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedRoutine(routine);
                    }
                  }}
                  className="bg-[#1a1d20] border border-white/[0.08] hover:border-[#00ff66]/50 rounded-xl p-6 flex flex-col justify-between transition-all cursor-pointer group text-left"
                >
                  <div>
                    {/* Üst Satır: Kategori İkonu + Kategori Adı ve Süre */}
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.08] text-xs font-semibold text-[#00ff66]">
                        <CategoryIcon className="w-4 h-4 shrink-0" />
                        <span>{routine.category}</span>
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-xs text-[#94a3b8] tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
                        <span>{routine.durationMin} dk</span>
                      </div>
                    </div>

                    {/* Antrenman Adı */}
                    <h2 className="text-lg font-bold text-[#e2e8f0] group-hover:text-[#00ff66] transition-colors mb-2 line-clamp-2">
                      {routine.title}
                    </h2>

                    {/* Spor Aletleri Özeti */}
                    <div className="flex flex-wrap gap-1.5 mt-3 mb-5">
                      {routine.equipments?.slice(0, 3).map((eq, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded bg-[#121416] border border-white/[0.06] text-[11px] text-[#94a3b8]"
                        >
                          {eq}
                        </span>
                      ))}
                      {(routine.equipments?.length || 0) > 3 && (
                        <span className="px-2 py-1 rounded bg-[#121416] text-[11px] text-[#00ff66] font-medium">
                          +{(routine.equipments?.length || 0) - 3}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Alt Bilgi: Paylaşan ("Ayşe K.") ve Kalp (Beğeni) Butonu */}
                  <div className="space-y-2.5">
                    <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3 text-xs">
                      <div className="inline-flex items-center gap-2 text-[#e2e8f0]">
                        <div className="w-6 h-6 rounded-full bg-[#121416] border border-white/[0.1] flex items-center justify-center text-[#00ff66]">
                          <UserIcon className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium">{formattedAuthor}</span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleToggleLike(e, routine)}
                        disabled={likingId === routine.id}
                        aria-pressed={isLiked}
                        title={
                          !currentUser
                            ? 'Beğenmek için giriş yapın.'
                            : isLiked
                            ? 'Beğeniyi geri al'
                            : 'Antrenmanı beğen'
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors tabular-nums cursor-pointer disabled:opacity-60 ${
                          isLiked
                            ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                            : 'bg-[#121416] border-white/[0.1] text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66]'
                        }`}
                      >
                        <Heart
                          className="w-3.5 h-3.5 text-[#00ff66]"
                          fill={isLiked ? 'currentColor' : 'none'}
                        />
                        <span className="font-semibold">{likes}</span>
                      </button>
                    </div>

                    {showCardLoginNotice && (
                      <p
                        className="text-[11px] font-medium text-amber-400 text-right"
                        role="alert"
                      >
                        Beğenmek için giriş yapın.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Karta Tıklayınca Açılan Antrenman Detay Penceresi */}
      {selectedRoutine && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedRoutine(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="routine-detail-title"
        >
          <div
            className="bg-[#1a1d20] border border-white/[0.12] rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Detay Üst Başlık */}
            <div className="px-6 py-5 border-b border-white/[0.08] flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                {(() => {
                  const DetailIcon =
                    CATEGORY_ICON_MAP[selectedRoutine.category] || Dumbbell;
                  return (
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00ff66]">
                      <DetailIcon className="w-4 h-4" />
                      <span>{selectedRoutine.category} Programı</span>
                    </div>
                  );
                })()}
                <h2
                  id="routine-detail-title"
                  className="text-xl sm:text-2xl font-bold text-[#e2e8f0]"
                >
                  {selectedRoutine.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRoutine(null)}
                className="p-2 rounded-lg bg-[#121416] border border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                aria-label="Detayı kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Detay İçeriği */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Özet Bilgiler: Paylaşan, Süre, Haftalık Gün, Kalp (Beğeni) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08]">
                  <span className="text-[11px] text-[#94a3b8] block mb-1">
                    Paylaşan Üye
                  </span>
                  <span className="text-sm font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5 text-[#00ff66]" />
                    {formatPrivacyAuthorName(selectedRoutine.authorName)}
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08]">
                  <span className="text-[11px] text-[#94a3b8] block mb-1">
                    Antrenman Süresi
                  </span>
                  <span className="text-sm font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
                    {selectedRoutine.durationMin} dk
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08]">
                  <span className="text-[11px] text-[#94a3b8] block mb-1">
                    Haftalık Sıklık
                  </span>
                  <span className="text-sm font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
                    {selectedRoutine.targetDays} gün
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-[#94a3b8] block mb-1">
                      Beğeni
                    </span>
                    <span className="text-sm font-semibold text-[#e2e8f0] tabular-nums">
                      {selectedRoutine.likesCount ?? 0}
                    </span>
                  </div>
                  {(() => {
                    const isDetailLiked = likedRoutineIds.includes(
                      selectedRoutine.id
                    );
                    return (
                      <button
                        type="button"
                        disabled={likingId === selectedRoutine.id}
                        onClick={(e) => handleToggleLike(e, selectedRoutine)}
                        className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                          isDetailLiked
                            ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                            : 'bg-[#1a1d20] border-white/[0.12] text-[#e2e8f0] hover:border-[#00ff66]'
                        }`}
                        title={
                          !currentUser
                            ? 'Beğenmek için giriş yapın.'
                            : isDetailLiked
                            ? 'Beğeniyi geri al'
                            : 'Beğen'
                        }
                      >
                        <Heart
                          className="w-4 h-4 text-[#00ff66]"
                          fill={isDetailLiked ? 'currentColor' : 'none'}
                        />
                      </button>
                    );
                  })()}
                </div>
              </div>

              {!currentUser && loginPromptRoutineId === selectedRoutine.id && (
                <p
                  className="text-xs font-medium text-amber-400"
                  role="alert"
                >
                  Beğenmek için giriş yapın.
                </p>
              )}

              {/* Kullanılan Spor Aletleri */}
              <div>
                <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2.5">
                  Kullanılan Spor Aletleri ({selectedRoutine.equipments?.length || 0})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {selectedRoutine.equipments?.map((eq, i) => (
                    <span
                      key={i}
                      className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs font-medium text-[#e2e8f0]"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>

              {/* Uygulama Adımları */}
              <div>
                <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2.5">
                  Adım Adım Uygulama Planı ({selectedRoutine.steps?.length || 0} Adım)
                </h3>
                <ol className="space-y-2.5">
                  {selectedRoutine.steps?.map((stepText, idx) => (
                    <li
                      key={idx}
                      className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex items-start gap-3 text-sm text-[#e2e8f0]"
                    >
                      <span className="w-6 h-6 rounded-md bg-[#00ff66]/15 border border-[#00ff66]/40 text-[#00ff66] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Alt Kapatma Çubuğu */}
            <div className="px-6 py-4 border-t border-white/[0.08] bg-[#121416] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedRoutine(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94a3b8] hover:text-[#00ff66] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Keşfet Listesine Dön</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRoutine(null)}
                className="px-5 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] transition-colors cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
