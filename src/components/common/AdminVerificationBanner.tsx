import React, { useState } from 'react';
import {
  GoogleAuthProvider,
  linkWithPopup,
  sendEmailVerification,
  signInWithPopup,
} from 'firebase/auth';
import { CheckCircle2, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { notifyToast } from '../../utils/toast';

export default function AdminVerificationBanner() {
  const { t } = useTranslation();
  const {
    currentUser,
    pendingAdminVerification,
    refreshAccountAuth,
  } = useAuth();

  const [busyAction, setBusyAction] = useState<'google' | 'email' | 'refresh' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  if (!currentUser || !pendingAdminVerification) {
    return null;
  }

  const handleVerifyWithGoogle = async () => {
    setBusyAction('google');
    setErrorMessage('');
    setStatusMessage('');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        login_hint: currentUser.email || '',
      });
      try {
        await linkWithPopup(currentUser, provider);
      } catch (linkErr: unknown) {
        const code = (linkErr as { code?: string })?.code;
        if (
          code === 'auth/credential-already-in-use' ||
          code === 'auth/provider-already-linked' ||
          code === 'auth/email-already-in-use'
        ) {
          await signInWithPopup(auth, provider);
        } else {
          throw linkErr;
        }
      }
      const verified = await refreshAccountAuth();
      if (verified) {
        notifyToast.success(t('auth.adminVerifySuccess'));
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMessage(t('auth.adminVerifyPopupCancelled'));
      } else {
        setErrorMessage(t('auth.adminVerifyGoogleFailed'));
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendEmail = async () => {
    setBusyAction('email');
    setErrorMessage('');
    setStatusMessage('');
    try {
      await sendEmailVerification(currentUser);
      setStatusMessage(
        t('auth.adminVerifyEmailSent', { email: currentUser.email || '' })
      );
    } catch {
      setErrorMessage(t('auth.adminVerifyEmailFailed'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefreshStatus = async () => {
    setBusyAction('refresh');
    setErrorMessage('');
    setStatusMessage('');
    try {
      const verified = await refreshAccountAuth();
      if (verified) {
        notifyToast.success(t('auth.adminVerifySuccess'));
      } else {
        setErrorMessage(t('auth.adminVerifyStillPending'));
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-500/10 border-b border-amber-500/30 px-4 sm:px-6 py-3"
    >
      <div className="max-w-[1200px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-semibold text-[#e2e8f0]">
              {t('auth.adminVerifyBannerTitle')}
            </p>
            <p className="text-xs text-[#cbd5e1] leading-relaxed">
              {t('auth.adminVerifyBannerDesc', { email: currentUser.email || '' })}
            </p>
            {statusMessage && (
              <p className="text-xs font-medium text-[#00ff66] inline-flex items-center gap-1.5 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{statusMessage}</span>
              </p>
            )}
            {errorMessage && (
              <p className="text-xs font-medium text-amber-300 pt-1" role="alert">
                {errorMessage}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleVerifyWithGoogle}
            className="px-3.5 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
          >
            {busyAction === 'google'
              ? t('common.processing')
              : t('auth.adminVerifyGoogleBtn')}
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleSendEmail}
            className="px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/15 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Mail className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>
              {busyAction === 'email'
                ? t('common.processing')
                : t('auth.adminVerifyEmailBtn')}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleRefreshStatus}
            className="px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/15 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#38bdf8] ${
                busyAction === 'refresh' ? 'animate-spin' : ''
              }`}
            />
            <span>{t('auth.adminVerifyRefreshBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
