import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FeedbackRating,
  FeedbackTopic,
  TrainerAssignmentDoc,
  TrainerFeedbackDoc,
} from '../../types/fitness';
import { getTodayDateString } from '../../hooks/useWorkoutLogs';
import type { SaveTrainerFeedbackInput } from '../../hooks/useTrainerData';
import { formatTurkishDate } from '../../utils/membershipHelpers';

interface TrainerFeedbackTabProps {
  activeAssignments: TrainerAssignmentDoc[];
  selectedMemberId: string;
  feedbacks: TrainerFeedbackDoc[];
  loading: boolean;
  busyKey: string | null;
  actionError: string;
  onSaveFeedback: (input: SaveTrainerFeedbackInput) => Promise<boolean>;
  onDeleteFeedback: (feedbackId: string) => Promise<void>;
}

const TOPICS: FeedbackTopic[] = [
  'Performans Değerlendirmesi',
  'Form & Teknik',
  'Beslenme & Toparlanma',
  'Hedef Güncelleme',
];

const RATINGS: FeedbackRating[] = ['Harika', 'İyi', 'Geliştirilmeli'];

export default function TrainerFeedbackTab({
  activeAssignments,
  selectedMemberId,
  feedbacks,
  loading,
  busyKey,
  actionError,
  onSaveFeedback,
  onDeleteFeedback,
}: TrainerFeedbackTabProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en-US' : 'tr-TR';

  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(
    null
  );
  const [memberId, setMemberId] = useState<string>(selectedMemberId);
  const [topic, setTopic] = useState<FeedbackTopic>('Performans Değerlendirmesi');
  const [rating, setRating] = useState<FeedbackRating>('İyi');
  const [relatedDate, setRelatedDate] = useState<string>(getTodayDateString());
  const [message, setMessage] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!editingFeedbackId && selectedMemberId) {
      setMemberId(selectedMemberId);
    }
  }, [selectedMemberId, editingFeedbackId]);

  const resetForm = () => {
    setEditingFeedbackId(null);
    setMemberId(selectedMemberId || activeAssignments[0]?.memberId || '');
    setTopic('Performans Değerlendirmesi');
    setRating('İyi');
    setRelatedDate(getTodayDateString());
    setMessage('');
  };

  const handleEdit = (fb: TrainerFeedbackDoc) => {
    setSuccessMsg('');
    setEditingFeedbackId(fb.id);
    setMemberId(fb.memberId);
    setTopic(fb.topic);
    setRating(fb.rating);
    setRelatedDate(fb.relatedDate);
    setMessage(fb.message);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    const targetMember = activeAssignments.find((a) => a.memberId === memberId);
    if (!targetMember) return;

    const ok = await onSaveFeedback({
      feedbackId: editingFeedbackId || undefined,
      memberId: targetMember.memberId,
      memberName: targetMember.memberName,
      topic,
      rating,
      message,
      relatedDate,
    });

    if (ok) {
      setSuccessMsg(
        editingFeedbackId
          ? t('trainer.feedback.updatedSuccess')
          : t('trainer.feedback.sentSuccess', {
              name: targetMember.memberName,
            })
      );
      resetForm();
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSubmit}
        className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#e2e8f0] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00ff66]" />
              <span>
                {editingFeedbackId
                  ? t('trainer.feedback.formTitleEdit')
                  : t('trainer.feedback.formTitleCreate')}
              </span>
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              {t('trainer.feedback.formSubtitle')}
            </p>
          </div>
          {editingFeedbackId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-lg bg-[#121416] border border-white/[0.12] text-xs font-semibold text-[#94a3b8] hover:text-[#e2e8f0] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('common.cancel')}</span>
            </button>
          )}
        </div>

        {activeAssignments.length === 0 ? (
          <p className="text-xs text-amber-300">
            {t('trainer.feedback.noMembersWarning')}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-3">
                <label
                  htmlFor="fb-member"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.feedback.memberLabel')}
                </label>
                <select
                  id="fb-member"
                  disabled={Boolean(editingFeedbackId)}
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] disabled:opacity-60"
                >
                  {activeAssignments.map((a) => (
                    <option key={a.memberId} value={a.memberId}>
                      {a.memberName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="fb-topic"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.feedback.topicLabel')}
                </label>
                <select
                  id="fb-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as FeedbackTopic)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {TOPICS.map((tp) => (
                    <option key={tp} value={tp}>
                      {t(`trainer.feedback.topics.${tp}`, { defaultValue: tp })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="fb-rating"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.feedback.ratingLabel')}
                </label>
                <select
                  id="fb-rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value as FeedbackRating)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                >
                  {RATINGS.map((r) => (
                    <option key={r} value={r}>
                      {t(`trainer.feedback.ratings.${r}`, { defaultValue: r })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="fb-date"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  {t('trainer.feedback.dateLabel')}
                </label>
                <input
                  id="fb-date"
                  type="date"
                  required
                  value={relatedDate}
                  onChange={(e) => setRelatedDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="fb-message"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('trainer.feedback.messageLabel')}
              </label>
              <textarea
                id="fb-message"
                rows={3}
                required
                minLength={5}
                maxLength={800}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t('trainer.feedback.messagePlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-sm text-[#e2e8f0] placeholder-[#94a3b8]/50 focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            {actionError && (
              <p className="text-xs text-amber-400" role="alert">
                {actionError}
              </p>
            )}
            {successMsg && (
              <p
                className="text-xs text-[#00ff66] inline-flex items-center gap-1.5"
                role="status"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMsg}</span>
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={Boolean(busyKey)}
                className="px-5 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {editingFeedbackId
                    ? t('trainer.feedback.updateBtn')
                    : t('trainer.feedback.sendBtn')}
                </span>
              </button>
            </div>
          </>
        )}
      </form>

      {/* Gönderilen Geri Bildirimler */}
      <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#e2e8f0]">
            {t('trainer.feedback.listTitle', { count: feedbacks.length })}
          </h3>
        </div>

        {loading ? (
          <p className="text-xs text-[#94a3b8] py-4">{t('common.loading')}</p>
        ) : feedbacks.length === 0 ? (
          <p className="text-xs text-[#94a3b8] py-6 text-center">
            {t('trainer.feedback.emptyList')}
          </p>
        ) : (
          <div className="space-y-3">
            {feedbacks.map((fb) => {
              const isBusy = busyKey === fb.id;
              return (
                <div
                  key={fb.id}
                  className="p-4 rounded-lg bg-[#121416] border border-white/[0.08] space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs text-[#94a3b8]">
                        <span
                          className={`font-semibold ${
                            fb.rating === 'Harika'
                              ? 'text-[#00ff66]'
                              : fb.rating === 'İyi'
                              ? 'text-[#38bdf8]'
                              : 'text-amber-400'
                          }`}
                        >
                          {t(`trainer.feedback.ratings.${fb.rating}`, {
                            defaultValue: fb.rating,
                          })}
                        </span>{' '}
                        ·{' '}
                        <span>
                          {t(`trainer.feedback.topics.${fb.topic}`, {
                            defaultValue: fb.topic,
                          })}
                        </span>{' '}
                        ·{' '}
                        <span className="text-[#e2e8f0] font-medium">
                          {fb.memberName}
                        </span>{' '}
                        ·{' '}
                        <span className="tabular-nums">
                          {formatTurkishDate(fb.relatedDate, locale)}
                        </span>{' '}
                        ·{' '}
                        <span
                          className={
                            fb.memberRead ? 'text-[#00ff66]' : 'text-[#94a3b8]'
                          }
                        >
                          {fb.memberRead
                            ? t('trainer.feedback.memberRead')
                            : t('trainer.feedback.memberUnread')}
                        </span>
                      </p>
                      <p className="text-sm text-[#e2e8f0] leading-relaxed pt-1">
                        {fb.message}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleEdit(fb)}
                        aria-label={t('trainer.feedback.editAria')}
                        className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] hover:border-[#00ff66] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDeleteFeedback(fb.id)}
                        aria-label={t('trainer.feedback.deleteAria')}
                        className="p-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#94a3b8] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
