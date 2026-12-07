import React, { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Dumbbell, X } from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { useGymStatus } from './contexts/GymStatusContext';
import {
  EXPLORE_PAGE_SIZE,
  useExploreRoutines,
} from './hooks/useExploreRoutines';
import ExploreFilters from './components/explore/ExploreFilters';
import RoutineCard from './components/explore/RoutineCard';
import RoutineDetailModal from './components/explore/RoutineDetailModal';
import WeeklyLeaderboardPanel from './components/explore/WeeklyLeaderboardPanel';
import MonthlyChallengesSection from './components/challenges/MonthlyChallengesSection';
import {
  EmptyStateCard,
  LoadingSkeleton,
} from './components/common/StateFeedback';

export { formatPrivacyAuthorName } from './utils/exploreHelpers';
export type { ExploreRoutineDoc } from './types/fitness';

export default function ExplorePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id?: string }>();
  const initialRoutineId = id ? decodeURIComponent(id) : undefined;
  const { currentUser, userRole } = useAuth();
  const { openShareWorkout } = useGymStatus();
  const isAdmin = userRole === 'yonetici';
  const {
    routines,
    loading,
    likedRoutineIds,
    followingIds,
    leaderboardEntries,
    reviews,
    reviewsLoading,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedGoal,
    setSelectedGoal,
    selectedMuscle,
    setSelectedMuscle,
    selectedDuration,
    setSelectedDuration,
    selectedEquipment,
    setSelectedEquipment,
    onlyFollowing,
    setOnlyFollowing,
    availableEquipments,
    hasActiveFilters,
    resetFilters,
    sortBy,
    setSortBy,
    selectedRoutine,
    setSelectedRoutine,
    likingId,
    busyFollowId,
    submittingReview,
    deletingReviewId,
    submittingReport,
    loginPromptRoutineId,
    setLoginPromptRoutineId,
    globalLoginWarning,
    setGlobalLoginWarning,
    pageLimit,
    setPageLimit,
    filteredAndSortedRoutines,
    handleToggleLike,
    handleToggleFollow,
    handleSubmitReview,
    handleDeleteReview,
    handleSubmitReport,
  } = useExploreRoutines(currentUser, initialRoutineId);

  useEffect(() => {
    if (!initialRoutineId) {
      setSelectedRoutine(null);
    }
  }, [initialRoutineId, setSelectedRoutine]);

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {t('explore.eyebrow')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('explore.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('explore.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('common.backHome')}
            </button>
          </div>
        </div>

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
              <button
                type="button"
                onClick={() => navigate('/giris')}
                className="px-3.5 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] font-semibold hover:bg-[#10b981] transition-colors cursor-pointer"
              >
                {t('common.loginLower')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGlobalLoginWarning('');
                  setLoginPromptRoutineId(null);
                }}
                className="p-1 text-amber-300 hover:text-white cursor-pointer"
                aria-label={t('explore.closeWarningAria')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <MonthlyChallengesSection currentUser={currentUser} isAdmin={isAdmin} />

        <WeeklyLeaderboardPanel
          entries={leaderboardEntries}
          currentUserId={currentUser?.uid}
          followingIds={followingIds}
          busyFollowId={busyFollowId}
          onToggleFollow={handleToggleFollow}
        />

        <ExploreFilters
          searchQuery={searchQuery}
          onChangeSearchQuery={setSearchQuery}
          selectedCategory={selectedCategory}
          onChangeCategory={setSelectedCategory}
          selectedGoal={selectedGoal}
          onChangeGoal={setSelectedGoal}
          selectedMuscle={selectedMuscle}
          onChangeMuscle={setSelectedMuscle}
          selectedDuration={selectedDuration}
          onChangeDuration={setSelectedDuration}
          selectedEquipment={selectedEquipment}
          onChangeEquipment={setSelectedEquipment}
          availableEquipments={availableEquipments}
          onlyFollowing={onlyFollowing}
          onToggleOnlyFollowing={() => setOnlyFollowing((prev) => !prev)}
          followingCount={followingIds.length}
          isAuthenticated={Boolean(currentUser)}
          sortBy={sortBy}
          onChangeSortBy={setSortBy}
          totalResults={filteredAndSortedRoutines.length}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
        />

        {loading ? (
          <LoadingSkeleton
            variant="cards"
            count={6}
            label={t('explore.loading')}
          />
        ) : filteredAndSortedRoutines.length === 0 ? (
          <EmptyStateCard
            icon={Dumbbell}
            title={
              routines.length === 0
                ? t('explore.emptyNoRoutinesTitle')
                : onlyFollowing
                ? t('explore.emptyFollowingTitle')
                : t('explore.emptyFilteredTitle')
            }
            description={
              routines.length === 0
                ? t('explore.emptyNoRoutinesDesc')
                : t('explore.emptyFilteredDesc')
            }
            actionLabel={
              routines.length === 0
                ? t('explore.shareWorkoutAction')
                : hasActiveFilters
                ? t('explore.clearFiltersAction')
                : undefined
            }
            onAction={
              routines.length === 0
                ? openShareWorkout
                : hasActiveFilters
                ? resetFilters
                : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAndSortedRoutines.map((routine) => (
              <RoutineCard
                key={routine.id}
                routine={routine}
                isLiked={likedRoutineIds.includes(routine.id)}
                isLiking={likingId === routine.id}
                isFollowingAuthor={followingIds.includes(routine.userId)}
                isAuthenticated={Boolean(currentUser)}
                showLoginNotice={!currentUser && loginPromptRoutineId === routine.id}
                onSelect={(r) => {
                  setSelectedRoutine(r);
                  navigate(`/rutin/${encodeURIComponent(r.id)}${location.search}`);
                }}
                onToggleLike={handleToggleLike}
              />
            ))}
          </div>
        )}

        {!loading && routines.length >= pageLimit && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setPageLimit((prev) => prev + EXPLORE_PAGE_SIZE)}
              className="px-6 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.12] rounded-xl hover:border-[#00ff66] hover:text-[#00ff66] transition-colors cursor-pointer"
            >
              {t('explore.loadMore')}
            </button>
          </div>
        )}
      </div>

      {selectedRoutine && (
        <RoutineDetailModal
          routine={selectedRoutine}
          currentUserId={currentUser?.uid}
          isAdmin={isAdmin}
          isLiked={likedRoutineIds.includes(selectedRoutine.id)}
          isLiking={likingId === selectedRoutine.id}
          isFollowingAuthor={followingIds.includes(selectedRoutine.userId)}
          isBusyFollow={busyFollowId === selectedRoutine.userId}
          isAuthenticated={Boolean(currentUser)}
          showLoginNotice={
            !currentUser && loginPromptRoutineId === selectedRoutine.id
          }
          reviews={reviews}
          reviewsLoading={reviewsLoading}
          submittingReview={submittingReview}
          deletingReviewId={deletingReviewId}
          submittingReport={submittingReport}
          onClose={() => {
            setSelectedRoutine(null);
            navigate(`/kesfet${location.search}`);
          }}
          onToggleLike={handleToggleLike}
          onToggleFollow={handleToggleFollow}
          onSubmitReview={handleSubmitReview}
          onDeleteReview={handleDeleteReview}
          onSubmitReport={handleSubmitReport}
        />
      )}
    </section>
  );
}
