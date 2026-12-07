import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  query,
  where,
} from 'firebase/firestore';
import { ArrowRight, Trash2, Bookmark, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from './firebase';
import { useAuth } from './contexts/AuthContext';
import { EQUIPMENT_LIST } from './data/equipment';
import { getLocalizedEquipmentItem } from './data/equipmentLocalized';
import type { EquipmentItem } from './types/fitness';
import EquipmentVideoGuideModal from './components/equipment/EquipmentVideoGuideModal';
import {
  EmptyStateCard,
  LoadingSkeleton,
} from './components/common/StateFeedback';
import { useFirestoreCollectionQuery } from './hooks/useFirestoreSubscriptionQuery';

export interface FavoriteEquipmentDoc {
  userId: string;
  equipmentId: string;
  name: string;
  zone: string;
  targetMuscle: string;
  sets: string;
  duration: string;
}

export default function FavoritesPage() {
  const { currentUser } = useAuth();
  if (!currentUser) return null;
  return <FavoritesContent user={currentUser} />;
}

function FavoritesContent({ user }: { user: User }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { setActiveEquipment } = useAuth();
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [guideEquipment, setGuideEquipment] = useState<EquipmentItem | null>(null);

  const displayName = user.displayName || user.email?.split('@')[0] || t('common.member');

  const favPath = `users/${user.uid}/favorites`;

  const { data: favorites = [], isLoading: loading } =
    useFirestoreCollectionQuery<FavoriteEquipmentDoc>({
      queryKey: ['memberFavoritesList', user.uid],
      firestorePath: favPath,
      enabled: Boolean(user.uid),
      initialData: [],
      buildQuery: () =>
        query(collection(db, favPath), where('userId', '==', user.uid)),
      mapSnapshot: (snapshot) =>
        snapshot.docs.map((docSnap) => docSnap.data() as FavoriteEquipmentDoc),
    });

  const handleRemoveFavorite = async (equipmentId: string) => {
    setActionError('');
    setRemovingId(equipmentId);
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'favorites', equipmentId));
    } catch (error) {
      console.error('Favorite delete error:', error);
      setActionError(t('favorites.removeError'));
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
              {t('favorites.eyebrow', { name: displayName })}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('favorites.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('favorites.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            {t('common.backHome')}
          </button>
        </div>

        {actionError && (
          <div
            className="mb-6 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300"
            role="alert"
          >
            {actionError}
          </div>
        )}

        {loading ? (
          <LoadingSkeleton
            variant="cards"
            count={4}
            label={t('favorites.loading')}
          />
        ) : favorites.length === 0 ? (
          <EmptyStateCard
            icon={Bookmark}
            title={t('favorites.emptyTitle')}
            description={t('favorites.emptyDesc')}
            actionLabel={t('favorites.emptyAction')}
            onAction={() => navigate('/')}
            className="max-w-lg mx-auto"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {favorites.map((item) => {
              const matchedGuide = EQUIPMENT_LIST.find(
                (eq) => eq.id === item.equipmentId
              );
              const displayGuide = matchedGuide
                ? getLocalizedEquipmentItem(matchedGuide, i18n.language)
                : null;
              return (
                <div
                  key={item.equipmentId}
                  className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="text-xs text-[#00ff66] font-medium">
                        {displayGuide?.zone || item.zone} ·{' '}
                        <span className="tabular-nums">
                          {displayGuide?.sets || item.sets}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={removingId === item.equipmentId}
                        onClick={() => handleRemoveFavorite(item.equipmentId)}
                        className="text-xs text-[#94a3b8] hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title={t('favorites.removeTitle')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('common.remove')}</span>
                      </button>
                    </div>
                    <h2 className="text-lg font-semibold text-[#e2e8f0] mb-1.5">
                      {displayGuide?.name || item.name}
                    </h2>
                    <p className="text-sm text-[#94a3b8]">
                      {t('favorites.targetMuscle')}:{' '}
                      <span className="text-[#e2e8f0]">
                        {displayGuide?.targetMuscle || item.targetMuscle}
                      </span>{' '}
                      · {t('favorites.duration')}:{' '}
                      <span className="text-[#e2e8f0] tabular-nums">
                        {displayGuide?.duration || item.duration}
                      </span>
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs text-[#94a3b8]">
                    {matchedGuide ? (
                      <button
                        type="button"
                        onClick={() => setGuideEquipment(matchedGuide)}
                        className="px-3 py-1.5 rounded-lg bg-[#00ff66]/15 border border-[#00ff66]/40 text-[#00ff66] font-semibold hover:bg-[#00ff66] hover:text-[#121416] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{t('favorites.videoGuideBtn')}</span>
                      </button>
                    ) : (
                      <span>{t('favorites.savedStation')}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (matchedGuide) {
                          setActiveEquipment(matchedGuide);
                        }
                        navigate('/');
                        setTimeout(() => {
                          document
                            .getElementById('alet-rehberi')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }, 50);
                      }}
                      className="text-[#00ff66] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{t('favorites.viewInGuide')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <EquipmentVideoGuideModal
        equipment={guideEquipment}
        isFavorite={
          guideEquipment
            ? favorites.some((f) => f.equipmentId === guideEquipment.id)
            : false
        }
        togglingFav={
          guideEquipment ? removingId === guideEquipment.id : false
        }
        onToggleFavorite={(eq) => {
          void handleRemoveFavorite(eq.id);
          setGuideEquipment(null);
        }}
        onClose={() => setGuideEquipment(null)}
      />
    </section>
  );
}
