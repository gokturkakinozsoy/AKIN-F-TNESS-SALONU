import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Shield,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UserRole } from '../../types/fitness';
import {
  deleteUserAccountAndData,
  exportUserPersonalDataJson,
  recordUserKvkkConsent,
} from '../../services/kvkkService';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { useAccessibleModal } from '../../hooks/useAccessibleModal';
import KvkkPolicyModal from '../legal/KvkkPolicyModal';

interface KvkkPrivacySectionProps {
  user: User;
  userRole: UserRole;
  kvkkConsent?: boolean;
  kvkkConsentAtSeconds?: number;
  onAccountDeleted: () => void;
}

export default function KvkkPrivacySection({
  user,
  userRole,
  kvkkConsent,
  kvkkConsentAtSeconds,
  onAccountDeleted,
}: KvkkPrivacySectionProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith('en') ? 'en-US' : 'tr-TR';
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busyExport, setBusyExport] = useState(false);
  const [busyConsent, setBusyConsent] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const deleteModalRef = useAccessibleModal<HTMLFormElement>({
    isOpen: showDeleteConfirm,
    onClose: () => setShowDeleteConfirm(false),
    disableClose: busyDelete,
  });

  const formattedConsentDate = kvkkConsentAtSeconds
    ? new Date(kvkkConsentAtSeconds * 1000).toLocaleString(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const handleDownloadJson = async () => {
    setErrorMessage('');
    setStatusMessage('');
    setBusyExport(true);
    try {
      await exportUserPersonalDataJson(user);
      setStatusMessage(t('profile.kvkkExportSuccess'));
    } catch (err) {
      setErrorMessage(getFriendlyErrorMessage(err).message);
    } finally {
      setBusyExport(false);
    }
  };

  const handleRecordConsent = async () => {
    setErrorMessage('');
    setStatusMessage('');
    setBusyConsent(true);
    try {
      await recordUserKvkkConsent(user.uid);
      setStatusMessage(t('profile.kvkkConsentSaved'));
    } catch (err) {
      setErrorMessage(getFriendlyErrorMessage(err).message);
    } finally {
      setBusyConsent(false);
    }
  };

  const isDeleteKeywordValid = (value: string) => {
    const normalized = value.trim().toLocaleUpperCase('tr-TR');
    return normalized === 'SİL' || normalized === 'SIL';
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDeleteKeywordValid(confirmText)) {
      setErrorMessage(t('profile.kvkkDeleteConfirmKeywordError'));
      return;
    }

    setErrorMessage('');
    setBusyDelete(true);
    try {
      await deleteUserAccountAndData(user);
      setShowDeleteConfirm(false);
      onAccountDeleted();
    } catch (err) {
      if (err instanceof Error && err.message.includes('Yönetici veya antrenör')) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(getFriendlyErrorMessage(err).message);
      }
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#00ff66] inline-flex items-center gap-1.5">
            <Shield className="w-4 h-4" />
            <span>{t('profile.kvkkBadge')}</span>
          </p>
          <h2 className="font-display text-xl font-bold text-[#e2e8f0]">
            {t('profile.kvkkTitle')}
          </h2>
          <p className="text-xs text-[#94a3b8]">
            {t('profile.kvkkSubtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPolicyModal(true)}
          className="min-h-[42px] px-4 py-2 text-xs font-semibold rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.12] hover:border-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <FileText className="w-3.5 h-3.5 text-[#00ff66]" />
          <span>{t('profile.kvkkPolicyBtn')}</span>
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs text-[#00ff66]"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Açık Rıza Durumu */}
        <div className="bg-[#121416] border border-white/[0.07] rounded-xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#e2e8f0]">
                {t('profile.kvkkConsentStatusLabel')}
              </span>
              {kvkkConsent ? (
                <span className="text-[11px] font-semibold text-[#00ff66] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t('profile.kvkkApproved')}</span>
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-amber-300">
                  {t('profile.kvkkPending')}
                </span>
              )}
            </div>
            <p className="text-xs text-[#94a3b8] leading-relaxed">
              {kvkkConsent
                ? formattedConsentDate
                  ? t('profile.kvkkApprovedDate', { date: formattedConsentDate })
                  : t('profile.kvkkApprovedDefault')
                : t('profile.kvkkNotApprovedDesc')}
            </p>
          </div>

          {!kvkkConsent && (
            <button
              type="button"
              disabled={busyConsent}
              onClick={() => void handleRecordConsent()}
              className="min-h-[40px] w-full px-3.5 py-2 rounded-lg bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/35 hover:bg-[#00ff66] hover:text-[#121416] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {busyConsent ? t('common.saving') : t('profile.kvkkApproveBtn')}
            </button>
          )}
        </div>

        {/* 2. Veri Taşınabilirliği (JSON İndirme) */}
        <div className="bg-[#121416] border border-white/[0.07] rounded-xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#e2e8f0]">
              {t('profile.kvkkDownloadTitle')}
            </span>
            <p className="text-xs text-[#94a3b8] leading-relaxed">
              {t('profile.kvkkDownloadDesc')}
            </p>
          </div>

          <button
            type="button"
            disabled={busyExport}
            onClick={() => void handleDownloadJson()}
            className="min-h-[40px] w-full px-3.5 py-2 rounded-lg bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>
              {busyExport ? t('profile.kvkkPreparing') : t('profile.kvkkDownloadBtn')}
            </span>
          </button>
        </div>

        {/* 3. Hesabı ve Kişisel Verileri Sil */}
        <div className="bg-[#121416] border border-red-500/20 rounded-xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-red-300">
              {t('profile.kvkkDeleteTitle')}
            </span>
            <p className="text-xs text-[#94a3b8] leading-relaxed">
              {userRole === 'kullanici'
                ? t('profile.kvkkDeleteMemberDesc')
                : t('profile.kvkkDeleteStaffDesc')}
            </p>
          </div>

          <button
            type="button"
            disabled={userRole !== 'kullanici' || busyDelete}
            onClick={() => {
              setErrorMessage('');
              setConfirmText('');
              setShowDeleteConfirm(true);
            }}
            className="min-h-[40px] w-full px-3.5 py-2 rounded-lg bg-red-500/10 text-red-300 border border-red-500/30 hover:bg-red-500 hover:text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('profile.kvkkDeleteBtn')}</span>
          </button>
        </div>
      </div>

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kvkk-delete-title"
          onClick={() => !busyDelete && setShowDeleteConfirm(false)}
        >
          <form
            ref={deleteModalRef}
            tabIndex={-1}
            onSubmit={handleConfirmDelete}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#1a1d20] border border-red-500/35 rounded-2xl p-6 space-y-4 shadow-2xl focus:outline-none"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="kvkk-delete-title"
                  className="font-display text-lg font-bold text-[#e2e8f0]"
                >
                  {t('profile.kvkkDeleteModalTitle')}
                </h3>
                <p className="text-xs text-[#94a3b8] mt-1 leading-relaxed">
                  {t('profile.kvkkDeleteModalDesc')}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="kvkk-delete-confirm-input"
                className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
              >
                {t('profile.kvkkDeleteInputPrefix')}
                <strong className="text-red-300">
                  {t('profile.kvkkDeleteInputKeyword')}
                </strong>
                {t('profile.kvkkDeleteInputSuffix')}
              </label>
              <input
                id="kvkk-delete-confirm-input"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={t('profile.kvkkDeleteInputKeyword')}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121416] border border-white/[0.12] text-sm text-[#e2e8f0] focus:outline-none focus:border-red-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={busyDelete}
                onClick={() => setShowDeleteConfirm(false)}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#121416] text-xs font-semibold text-[#e2e8f0] border border-white/[0.12] cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={busyDelete || !isDeleteKeywordValid(confirmText)}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition-colors cursor-pointer disabled:opacity-50"
              >
                {busyDelete ? t('kvkk.deleting') : t('profile.kvkkDeletePermanentBtn')}
              </button>
            </div>
          </form>
        </div>
      )}

      <KvkkPolicyModal
        isOpen={showPolicyModal}
        onClose={() => setShowPolicyModal(false)}
        onAccept={!kvkkConsent ? () => void handleRecordConsent() : undefined}
        acceptLabel={t('profile.kvkkAcceptPolicyLabel')}
      />
    </div>
  );
}
