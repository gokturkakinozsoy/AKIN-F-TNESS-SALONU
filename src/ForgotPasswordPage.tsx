import React, { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import { auth } from './firebase';

interface ForgotPasswordPageProps {
  onBackToLogin: () => void;
}

export default function ForgotPasswordPage({ onBackToLogin }: ForgotPasswordPageProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (email.trim()) {
        await sendPasswordResetEmail(auth, email.trim());
      }
    } catch {
      // Her durumda aynı mesaj gösterilir
    } finally {
      setStatusMessage(t('auth.resetSentStatus'));
      setIsSubmitting(false);
    }
  };

  const handleBackClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onBackToLogin();
  };

  return (
    <div className="min-h-screen bg-[#121416] text-[#e2e8f0] flex flex-col justify-between">
      <header className="border-b border-white/[0.08] bg-[#121416]/90 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-6 h-18 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onBackToLogin}
            className="font-display text-2xl font-bold tracking-wide text-[#e2e8f0] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('brand.name')}
          </button>

          <button
            type="button"
            onClick={onBackToLogin}
            className="text-sm font-medium text-[#94a3b8] hover:text-[#00ff66] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('auth.backToLogin')}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {t('auth.eyebrow')}
            </p>
            <h1 className="font-display text-3xl font-bold text-[#e2e8f0] tracking-wide">
              {t('auth.forgotTitle')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('auth.forgotSubtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('auth.email')}
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth.emailPlaceholder')}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            {statusMessage && (
              <p className="text-xs font-medium text-[#00ff66]" role="status">
                {statusMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 bg-[#00ff66] text-[#121416] font-semibold text-sm rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? t('auth.sendingReset') : t('auth.sendResetBtn')}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
            <a
              href="#girise-don"
              onClick={handleBackClick}
              className="font-semibold text-[#00ff66] hover:underline"
            >
              {t('auth.backToLogin')}
            </a>
          </div>
        </div>
      </main>

      <footer className="py-6 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
        {t('footer.copyright')}
      </footer>
    </div>
  );
}
