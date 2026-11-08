import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { ArrowRight, Trash2, Bookmark } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface FavoriteEquipmentDoc {
  userId: string;
  equipmentId: string;
  name: string;
  zone: string;
  targetMuscle: string;
  sets: string;
  duration: string;
}

interface FavoritesPageProps {
  user: User;
  onGoHome: () => void;
  onSelectEquipmentInGuide?: (equipmentId: string) => void;
}

export default function FavoritesPage({
  user,
  onGoHome,
  onSelectEquipmentInGuide,
}: FavoritesPageProps) {
  const [favorites, setFavorites] = useState<FavoriteEquipmentDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const displayName = user.displayName || user.email?.split('@')[0] || 'Üye';

  useEffect(() => {
    const favPath = `users/${user.uid}/favorites`;
    const q = query(
      collection(db, favPath),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: FavoriteEquipmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as FavoriteEquipmentDoc;
          list.push(data);
        });
        setFavorites(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, favPath);
      }
    );

    return () => unsubscribe();
  }, [user.uid]);

  const handleRemoveFavorite = async (equipmentId: string) => {
    const docPath = `users/${user.uid}/favorites/${equipmentId}`;
    setRemovingId(equipmentId);
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'favorites', equipmentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              Kişisel Antrenman Listesi · {displayName}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              Favorilerim
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Firestore veritabanında hesabına bağlı olarak kaydedilen favori spor aletlerin ve istasyonların.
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

        {loading ? (
          <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
            Favori ekipmanların yükleniyor...
          </div>
        ) : favorites.length === 0 ? (
          <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-10 text-center max-w-lg mx-auto space-y-4">
            <div className="w-11 h-11 rounded-full bg-[#00ff66]/10 text-[#00ff66] flex items-center justify-center mx-auto">
              <Bookmark className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-[#e2e8f0]">
              Henüz Favori Alet Eklenmedi
            </h2>
            <p className="text-sm text-[#94a3b8] leading-relaxed">
              Ana sayfadaki &ldquo;Hedefini Seç, Kullanacağın Aletleri Hemen İncele&rdquo; bölümünden beğendiğin istasyonları favorilerine ekleyerek kendi antrenman listeni oluşturabilirsin.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onGoHome}
                className="px-5 py-2.5 bg-[#00ff66] text-[#121416] text-xs font-semibold rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer"
              >
                Alet Rehberine Git ve Keşfet
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {favorites.map((item) => (
              <div
                key={item.equipmentId}
                className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="text-xs text-[#00ff66] font-medium">
                      {item.zone} · <span className="tabular-nums">{item.sets}</span>
                    </div>
                    <button
                      type="button"
                      disabled={removingId === item.equipmentId}
                      onClick={() => handleRemoveFavorite(item.equipmentId)}
                      className="text-xs text-[#94a3b8] hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Favorilerden Çıkar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Kaldır</span>
                    </button>
                  </div>
                  <h2 className="text-lg font-semibold text-[#e2e8f0] mb-1.5">
                    {item.name}
                  </h2>
                  <p className="text-sm text-[#94a3b8]">
                    Hedef Kas Grubu: <span className="text-[#e2e8f0]">{item.targetMuscle}</span> · Süre:{' '}
                    <span className="text-[#e2e8f0] tabular-nums">{item.duration}</span>
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#94a3b8]">
                  <span>Hesabına Kayıtlı İstasyon</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectEquipmentInGuide) {
                        onSelectEquipmentInGuide(item.equipmentId);
                      } else {
                        onGoHome();
                      }
                    }}
                    className="text-[#00ff66] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Rehberde İncele</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
