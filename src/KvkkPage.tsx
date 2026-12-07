import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOptionalAuth } from './contexts/AuthContext';
import type { UserRole } from './types/fitness';
import {
  deleteUserAccountAndData,
  exportUserPersonalDataJson,
} from './services/kvkkService';

interface KvkkPageProps {
  currentUser?: User | null;
  userRole?: UserRole;
  onGoHome?: () => void;
  onGoToLogin?: () => void;
  onGoToProfile?: () => void;
}

export default function KvkkPage({
  currentUser: currentUserProp,
  userRole: userRoleProp,
  onGoHome: onGoHomeProp,
  onGoToLogin: onGoToLoginProp,
  onGoToProfile: onGoToProfileProp,
}: KvkkPageProps = {}) {
  const { t } = useTranslation();
  const authCtx = useOptionalAuth();
  const currentUser =
    currentUserProp !== undefined
      ? currentUserProp
      : (authCtx?.currentUser ?? null);
  const userRole = userRoleProp ?? authCtx?.userRole ?? 'kullanici';
  const onGoHome = onGoHomeProp ?? (() => authCtx?.navigateTo('/'));
  const onGoToLogin = onGoToLoginProp ?? (() => authCtx?.navigateTo('/giris'));
  const onGoToProfile =
    onGoToProfileProp ?? (() => authCtx?.navigateTo('/profil'));

  const [exporting, setExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleExport = async () => {
    if (!currentUser) return;
    setErrorMsg('');
    setExportSuccess(false);
    setExporting(true);
    try {
      await exportUserPersonalDataJson(currentUser);
      setExportSuccess(true);
    } catch {
      setErrorMsg(t('kvkk.exportError'));
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!currentUser) return;
    if (deleteConfirmText.trim().toLocaleUpperCase('tr-TR') !== 'SIL') {
      setErrorMsg(t('kvkk.confirmKeywordError'));
      return;
    }

    setErrorMsg('');
    setDeleting(true);
    try {
      await deleteUserAccountAndData(currentUser);
      onGoHome();
    } catch (err: unknown) {
      const fbErr = err as { code?: string; message?: string };
      if (fbErr.code === 'auth/requires-recent-login') {
        setErrorMsg(t('kvkk.recentLoginError'));
      } else {
        setErrorMsg(fbErr.message || t('kvkk.deleteGenericError'));
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="py-12 sm:py-16 lg:py-20 flex-1 bg-[#121416]">
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {t('kvkk.eyebrow')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('kvkk.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('kvkk.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('common.backHome')}</span>
          </button>
        </div>

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6 text-sm text-[#cbd5e1] leading-relaxed">
          <div className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#00ff66] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-semibold text-[#e2e8f0]">
                {t('kvkk.controller')}
              </p>
              <p className="text-[#94a3b8]">
                {t('kvkk.controllerDesc')}
              </p>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#00ff66]" />
              <span>{t('kvkk.section1Title')}</span>
            </h2>
            <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-[#121416] text-[#94a3b8] border-b border-white/[0.08]">
                    <th className="px-4 py-3 font-semibold">{t('kvkk.colCategory')}</th>
                    <th className="px-4 py-3 font-semibold">{t('kvkk.colData')}</th>
                    <th className="px-4 py-3 font-semibold">{t('kvkk.colPurpose')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-[#cbd5e1]">
                  <tr>
                    <td className="px-4 py-3 font-medium text-[#e2e8f0]">
                      {t('kvkk.catIdentity')}
                    </td>
                    <td className="px-4 py-3 text-[#94a3b8]">
                      {t('kvkk.dataIdentity')}
                    </td>
                    <td className="px-4 py-3 text-[#94a3b8]">
                      {t('kvkk.purposeIdentity')}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-[#e2e8f0]">
                      {t('kvkk.catPhysical')}
                    </td>
                    <td className="px-4 py-3 text-[#94a3b8]">
                      {t('kvkk.dataPhysical')}
                    </td>
                    <td className="px-4 py-3 text-[#94a3b8]">
                      {t('kvkk.purposePhysical')}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-[#e2e8f0]">
                      {t('kvkk.catMembership')}
                    </td>
                    <td className="px-4 py-3 text-[#94a3b8]">
                      {t('kvkk.dataMembership')}
                    </td>
                    <td className="px-4 py-3 text-[#94a3b8]">
                      {t('kvkk.purposeMembership')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#00ff66]" />
              <span>{t('kvkk.section2Title')}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#94a3b8]">
              {t('kvkk.section2P1')}
            </p>
            <p className="text-xs sm:text-sm text-[#94a3b8]">
              {t('kvkk.section2P2')}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#00ff66]" />
              <span>{t('kvkk.section3Title')}</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-[#94a3b8]">
              <li>{t('kvkk.right1')}</li>
              <li>{t('kvkk.right2')}</li>
              <li>{t('kvkk.right3')}</li>
              <li>{t('kvkk.right4')}</li>
              <li>{t('kvkk.right5')}</li>
            </ul>
          </section>
        </div>

        {/* Doğrudan Veri İndirme ve Hesap Silme İşlemleri */}
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#e2e8f0]">
                {t('kvkk.actionsTitle')}
              </h2>
              <p className="text-xs text-[#94a3b8] mt-1">
                {t('kvkk.actionsSubtitle')}
              </p>
            </div>
            {currentUser && (
              <button
                type="button"
                onClick={onGoToProfile}
                className="text-xs font-semibold text-[#00ff66] hover:underline cursor-pointer self-start sm:self-auto"
              >
                {t('kvkk.goToProfileSettings')}
              </button>
            )}
          </div>

          {!currentUser ? (
            <div className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[#94a3b8]">
                {t('kvkk.loginPrompt')}
              </p>
              <button
                type="button"
                onClick={onGoToLogin}
                className="min-h-[42px] px-5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('common.login')}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={exporting || deleting}
                  onClick={handleExport}
                  className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#121416] border border-[#00ff66]/40 text-[#00ff66] hover:bg-[#00ff66] hover:text-[#121416] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {exporting
                      ? t('kvkk.exportLoading')
                      : t('kvkk.exportBtn')}
                  </span>
                </button>

                {userRole === 'kullanici' ? (
                  <button
                    type="button"
                    disabled={exporting || deleting}
                    onClick={() => {
                      setShowDeleteConfirm((prev) => !prev);
                      setErrorMsg('');
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-lg bg-red-500/10 border border-red-500/35 text-red-400 hover:bg-red-500 hover:text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>{t('kvkk.deleteAccountBtn')}</span>
                  </button>
                ) : (
                  <span className="text-xs text-[#94a3b8] inline-flex items-center px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.08]">
                    {t('kvkk.staffRestriction')}
                  </span>
                )}
              </div>

              {exportSuccess && (
                <p
                  className="text-xs font-medium text-[#00ff66] flex items-center gap-1.5"
                  role="status"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t('kvkk.exportSuccess')}</span>
                </p>
              )}

              {errorMsg && (
                <p className="text-xs font-medium text-amber-400" role="alert">
                  {errorMsg}
                </p>
              )}

              {showDeleteConfirm && userRole === 'kullanici' && (
                <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/30 space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-red-200 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <p>{t('kvkk.deleteConfirmText')}</p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder={t('kvkk.deletePlaceholder')}
                      aria-label={t('kvkk.deleteInputAria')}
                      className="flex-1 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#121416] border border-red-500/40 text-sm text-[#e2e8f0] focus:outline-none focus:border-red-400"
                    />
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDeleteAccount}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {deleting ? t('kvkk.deleting') : t('kvkk.confirmDeleteBtn')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
