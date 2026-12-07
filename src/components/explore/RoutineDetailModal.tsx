import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Dumbbell,
  Flag,
  Heart,
  Link2,
  MessageSquare,
  Star,
  Trash2,
  User as UserIcon,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  ExploreRoutineDoc,
  RoutineReportReason,
  RoutineReviewDoc,
} from '../../types/fitness';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';
import {
  CATEGORY_ICON_MAP,
  computeAverageRating,
  formatPrivacyAuthorName,
} from '../../utils/exploreHelpers';

const REPORT_REASONS: RoutineReportReason[] = [
  'Uygunsuz İçerik',
  'Hatalı / Güvensiz Teknik',
  'Spam / Reklam',
  'Diğer',
];

interface RoutineDetailModalProps {
  routine: ExploreRoutineDoc;
  currentUserId?: string | null;
  isAdmin?: boolean;
  isLiked: boolean;
  isLiking: boolean;
  isFollowingAuthor?: boolean;
  isBusyFollow?: boolean;
  isAuthenticated: boolean;
  showLoginNotice: boolean;
  reviews?: RoutineReviewDoc[];
  reviewsLoading?: boolean;
  submittingReview?: boolean;
  deletingReviewId?: string | null;
  submittingReport?: boolean;
  onClose: () => void;
  onToggleLike: (e: React.MouseEvent, routine: ExploreRoutineDoc) => void;
  onToggleFollow?: (targetUserId: string, targetAuthorName: string) => void;
  onSubmitReview?: (
    routineId: string,
    rating: number,
    comment: string
  ) => Promise<boolean>;
  onDeleteReview?: (routineId: string, reviewUserId: string) => Promise<void>;
  onSubmitReport?: (
    routine: ExploreRoutineDoc,
    reason: RoutineReportReason,
    details: string
  ) => Promise<boolean>;
}

export default function RoutineDetailModal({
  routine,
  currentUserId,
  isAdmin = false,
  isLiked,
  isLiking,
  isFollowingAuthor = false,
  isBusyFollow = false,
  isAuthenticated,
  showLoginNotice,
  reviews = [],
  reviewsLoading = false,
  submittingReview = false,
  deletingReviewId = null,
  submittingReport = false,
  onClose,
  onToggleLike,
  onToggleFollow,
  onSubmitReview,
  onDeleteReview,
  onSubmitReport,
}: RoutineDetailModalProps) {
  const { t, i18n } = useTranslation();
  const DetailIcon = CATEGORY_ICON_MAP[routine.category] || Dumbbell;
  const [copiedLink, setCopiedLink] = useState(false);
  const modalRef = useAccessibleModal({ isOpen: true, onClose });

  const myExistingReview = useMemo(
    () =>
      currentUserId
        ? reviews.find((rev) => rev.userId === currentUserId) ?? null
        : null,
    [reviews, currentUserId]
  );

  const [ratingInput, setRatingInput] = useState<number>(5);
  const [commentInput, setCommentInput] = useState<string>('');
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState<RoutineReportReason>(
    'Hatalı / Güvensiz Teknik'
  );
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  useEffect(() => {
    if (myExistingReview) {
      setRatingInput(myExistingReview.rating);
      setCommentInput(myExistingReview.comment || '');
    } else {
      setRatingInput(5);
      setCommentInput('');
    }
  }, [myExistingReview, routine.id]);

  useEffect(() => {
    setShowReportForm(false);
    setReportDetails('');
    setReportSubmitted(false);
  }, [routine.id]);

  const ratingInfo = computeAverageRating(routine.ratingSum, routine.ratingCount);
  const isSelfAuthor = Boolean(currentUserId && routine.userId === currentUserId);
  const formattedAuthor = formatPrivacyAuthorName(routine.authorName);

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/rutin/${encodeURIComponent(routine.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard izinleri yoksa sessizce yok sayılır.
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitReview) return;
    const ok = await onSubmitReview(routine.id, ratingInput, commentInput);
    if (ok && !myExistingReview) {
      setCommentInput('');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitReport) return;
    const ok = await onSubmitReport(routine, reportReason, reportDetails);
    if (ok) {
      setReportSubmitted(true);
      setShowReportForm(false);
      setReportDetails('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="routine-detail-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="bg-[#1a1d20] border border-white/[0.12] rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00ff66]">
              <DetailIcon className="w-4 h-4 shrink-0" />
              <span>{t('explore.programCategorySuffix', { category: routine.category })}</span>
              {ratingInfo.count > 0 && (
                <span className="text-amber-300 inline-flex items-center gap-1 tabular-nums">
                  · <Star className="w-3.5 h-3.5 fill-current inline" />{' '}
                  {ratingInfo.average.toFixed(1)} ({ratingInfo.count})
                </span>
              )}
            </div>
            <h2
              id="routine-detail-title"
              className="text-xl sm:text-2xl font-bold text-[#e2e8f0]"
            >
              {routine.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.08] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title={t('explore.copyShareLinkTitle')}
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#00ff66]" />
                  <span className="text-[#00ff66]">{t('explore.copied')}</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5 text-[#00ff66]" />
                  <span className="hidden sm:inline">{t('explore.copyLinkBtn')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowReportForm((prev) => !prev)}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                showReportForm
                  ? 'bg-rose-500/15 border-rose-500/50 text-rose-300'
                  : 'bg-[#121416] border-white/[0.08] text-[#94a3b8] hover:text-rose-300 hover:border-rose-500/40'
              }`}
              aria-label={t('explore.reportRoutineAria')}
              title={t('explore.reportRoutineTitle')}
            >
              <Flag className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-[#121416] border border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
              aria-label={t('explore.closeDetailAria')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {reportSubmitted && (
            <div className="p-3.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/35 text-xs text-[#00ff66] font-medium">
              {t('explore.reportSentBanner')}
            </div>
          )}

          {showReportForm && (
            <form
              onSubmit={handleReportSubmit}
              className="p-4 rounded-xl bg-rose-500/5 border border-rose-500/30 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5" />
                  <span>{t('explore.reportFormHeading')}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowReportForm(false)}
                  className="text-xs text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
              </div>

              {!isAuthenticated ? (
                <p className="text-xs text-amber-300">
                  {t('explore.reportLoginRequired')}
                </p>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="report-reason-select"
                      className="block text-[11px] font-medium text-[#cbd5e1] mb-1"
                    >
                      {t('explore.reportReasonLabel')}
                    </label>
                    <select
                      id="report-reason-select"
                      value={reportReason}
                      onChange={(e) =>
                        setReportReason(e.target.value as RoutineReportReason)
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-rose-400"
                    >
                      {REPORT_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {t(`explore.reportReasons.${reason}`)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="report-details-input"
                      className="block text-[11px] font-medium text-[#cbd5e1] mb-1"
                    >
                      {t('explore.reportDetailsLabel')}
                    </label>
                    <textarea
                      id="report-details-input"
                      rows={2}
                      maxLength={400}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder={t('explore.reportDetailsPlaceholder')}
                      className="w-full px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-rose-400"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingReport}
                      className="px-4 py-2 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {submittingReport ? t('explore.reportSending') : t('explore.reportSendBtn')}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex flex-col justify-between gap-2">
              <div>
                <span className="text-[11px] text-[#94a3b8] block mb-1">
                  {t('explore.authorLabel')}
                </span>
                <span className="text-sm font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
                  <span className="truncate">{formattedAuthor}</span>
                </span>
              </div>
              {!isSelfAuthor && routine.userId && onToggleFollow && (
                <button
                  type="button"
                  disabled={isBusyFollow}
                  onClick={() =>
                    onToggleFollow(routine.userId, routine.authorName)
                  }
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    isFollowingAuthor
                      ? 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-[#38bdf8]'
                      : 'bg-[#1a1d20] border-white/[0.12] text-[#e2e8f0] hover:border-[#00ff66]'
                  }`}
                >
                  {isFollowingAuthor ? (
                    <>
                      <UserCheck className="w-3 h-3" />
                      <span>{t('explore.followingStatus')}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3 h-3" />
                      <span>{t('explore.followAction')}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08]">
              <span className="text-[11px] text-[#94a3b8] block mb-1">
                {t('explore.workoutDurationLabel')}
              </span>
              <span className="text-sm font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
                {t('explore.durationMinShort', { min: routine.durationMin })}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08]">
              <span className="text-[11px] text-[#94a3b8] block mb-1">
                {t('explore.weeklyFreqLabel')}
              </span>
              <span className="text-sm font-semibold text-[#e2e8f0] inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
                {t('explore.daysValue', { count: routine.targetDays })}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] text-[#94a3b8] block mb-1">
                  {t('explore.likesLabel')}
                </span>
                <span className="text-sm font-semibold text-[#e2e8f0] tabular-nums">
                  {routine.likesCount ?? 0}
                </span>
              </div>
              <button
                type="button"
                disabled={isLiking}
                onClick={(e) => onToggleLike(e, routine)}
                className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                  isLiked
                    ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                    : 'bg-[#1a1d20] border-white/[0.12] text-[#e2e8f0] hover:border-[#00ff66]'
                }`}
                title={
                  !isAuthenticated
                    ? t('explore.loginToLikeTitle')
                    : isLiked
                    ? t('explore.unlikeTitle')
                    : t('explore.likeSimpleTitle')
                }
              >
                <Heart
                  className="w-4 h-4 text-[#00ff66]"
                  fill={isLiked ? 'currentColor' : 'none'}
                />
              </button>
            </div>
          </div>

          {showLoginNotice && (
            <p className="text-xs font-medium text-amber-400" role="alert">
              {t('explore.loginToLikeTitle')}
            </p>
          )}

          <div>
            <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2.5">
              {t('explore.equipmentsUsedTitle', { count: routine.equipments?.length || 0 })}
            </h3>
            <div className="flex flex-wrap gap-2">
              {routine.equipments?.map((eq, i) => (
                <span
                  key={i}
                  className="px-3.5 py-1.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs font-medium text-[#e2e8f0]"
                >
                  {eq}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider mb-2.5">
              {t('explore.stepsPlanTitle', { count: routine.steps?.length || 0 })}
            </h3>
            <ol className="space-y-2.5">
              {routine.steps?.map((stepText, idx) => (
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

          {/* Yorumlar ve Yıldız Puanlama */}
          <div className="pt-4 border-t border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#00ff66] uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{t('explore.reviewsTitle')}</span>
              </h3>
              <span className="text-xs text-[#cbd5e1] tabular-nums">
                {ratingInfo.count > 0
                  ? t('explore.reviewsSummary', {
                      avg: ratingInfo.average.toFixed(1),
                      count: ratingInfo.count,
                    })
                  : t('explore.noReviewsCount')}
              </span>
            </div>

            {isAuthenticated ? (
              <form
                onSubmit={handleReviewSubmit}
                className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#e2e8f0]">
                    {myExistingReview
                      ? t('explore.updateReviewHeading')
                      : t('explore.rateProgramHeading')}
                  </span>
                  <div
                    className="flex items-center gap-1"
                    role="group"
                    aria-label={t('explore.starRatingGroupAria')}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        aria-label={t('explore.starAria', { count: star })}
                        aria-pressed={ratingInput === star}
                        className="p-1 cursor-pointer transition-transform hover:scale-110"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= ratingInput
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-[#475569]'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-1.5 text-xs font-bold text-amber-300 tabular-nums">
                      {ratingInput}/5
                    </span>
                  </div>
                </div>

                <textarea
                  rows={2}
                  maxLength={500}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={t('explore.reviewCommentPlaceholder')}
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#94a3b8] tabular-nums">
                    {commentInput.length}/500
                  </span>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-bold hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {submittingReview
                      ? t('common.saving')
                      : myExistingReview
                      ? t('explore.updateReviewBtn')
                      : t('explore.submitRatingBtn')}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] text-xs text-[#94a3b8]">
                {t('explore.loginToReviewNotice')}
              </div>
            )}

            {reviewsLoading ? (
              <p className="text-xs text-[#94a3b8]">{t('explore.reviewsLoading')}</p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">
                {t('explore.firstReviewPrompt')}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {reviews.map((rev) => {
                  const canDelete = Boolean(
                    currentUserId && (rev.userId === currentUserId || isAdmin)
                  );
                  const tsSeconds =
                    rev.updatedAt?.seconds ?? rev.createdAt?.seconds;
                  const dateLocale = i18n.language === 'en' ? 'en-US' : 'tr-TR';
                  const dateLabel = tsSeconds
                    ? new Date(tsSeconds * 1000).toLocaleDateString(dateLocale, {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : t('explore.justNow');

                  return (
                    <li
                      key={rev.id}
                      className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.08] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-[#e2e8f0] truncate">
                            {formatPrivacyAuthorName(rev.authorName)}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-amber-400 text-xs font-semibold tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                            <span>{rev.rating}</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-[#94a3b8] tabular-nums">
                            {dateLabel}
                          </span>
                          {canDelete && onDeleteReview && (
                            <button
                              type="button"
                              disabled={deletingReviewId === rev.userId}
                              onClick={() =>
                                void onDeleteReview(routine.id, rev.userId)
                              }
                              className="p-1 text-[#94a3b8] hover:text-rose-400 cursor-pointer disabled:opacity-50"
                              aria-label={t('explore.deleteReviewAria')}
                              title={t('explore.deleteReviewAria')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-[#cbd5e1] leading-relaxed">
                          {rev.comment}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/[0.08] bg-[#121416] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94a3b8] hover:text-[#00ff66] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('explore.backToExploreBtn')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.12] text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] transition-colors cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
