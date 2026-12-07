import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth } from './firebase';
import {
  LoginFormSchema,
  type LoginFormValues,
} from '../shared/schemas/workoutSchemas';

interface LoginPageProps {
  onSuccess: () => void;
  onGoToRegister: () => void;
  onForgotPassword?: () => void;
  onGoHome?: () => void;
}

export default function LoginPage({
  onSuccess,
  onGoToRegister,
  onForgotPassword,
  onGoHome,
}: LoginPageProps) {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(LoginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMsg('');
    setInfoMsg('');
    try {
      await signInWithEmailAndPassword(auth, values.email.trim(), values.password);
      onSuccess();
    } catch (err: unknown) {
      const fbErr = err as { code?: string };
      if (
        fbErr.code === 'auth/invalid-credential' ||
        fbErr.code === 'auth/user-not-found' ||
        fbErr.code === 'auth/wrong-password'
      ) {
        setErrorMsg(t('auth.loginInvalidCredentials'));
      } else if (fbErr.code === 'auth/too-many-requests') {
        setErrorMsg(t('auth.loginTooManyRequests'));
      } else if (fbErr.code === 'auth/invalid-email') {
        setErrorMsg(t('auth.invalidEmail'));
      } else if (fbErr.code === 'auth/user-disabled') {
        setErrorMsg(t('auth.userDisabled'));
      } else if (fbErr.code === 'auth/network-request-failed') {
        setErrorMsg(t('auth.networkFailed'));
      } else {
        setErrorMsg(t('auth.loginGenericError'));
      }
    }
  };

  const handleForgotPasswordClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setErrorMsg('');
    if (onForgotPassword) {
      onForgotPassword();
    } else {
      setInfoMsg(t('auth.forgotInlineInfo'));
    }
  };

  const handleRegisterClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onGoToRegister();
  };

  return (
    <div className="min-h-screen bg-[#121416] text-[#e2e8f0] flex flex-col justify-between">
      <header className="border-b border-white/[0.08] bg-[#121416]/90 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 sm:h-18 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={onGoHome || onSuccess}
            className="font-display text-lg sm:text-2xl font-bold tracking-wide text-[#e2e8f0] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('brand.name')}
          </button>

          <button
            type="button"
            onClick={onGoToRegister}
            className="min-h-[40px] px-2 text-sm font-medium text-[#94a3b8] hover:text-[#00ff66] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('auth.registerLink')}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-md bg-[#1a1d20] border border-white/[0.08] rounded-xl p-5 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {t('auth.eyebrow')}
            </p>
            <h1 className="font-display text-3xl font-bold text-[#e2e8f0] tracking-wide">
              {t('auth.loginTitle')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('auth.loginSubtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('auth.email')}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                {...register('email', {
                  onChange: () => {
                    if (errorMsg) setErrorMsg('');
                  },
                })}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              {errors.email?.message && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-[#e2e8f0]"
                >
                  {t('auth.password')}
                </label>
                <a
                  href="#sifremi-unuttum"
                  onClick={handleForgotPasswordClick}
                  className="text-xs font-medium text-[#00ff66] hover:underline"
                >
                  {t('auth.forgotPassword')}
                </a>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={t('auth.passwordPlaceholder')}
                  {...register('password', {
                    onChange: () => {
                      if (errorMsg) setErrorMsg('');
                    },
                  })}
                  className="w-full pl-4 pr-11 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#e2e8f0] p-1 cursor-pointer transition-colors"
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {errors.password?.message && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {errors.password.message}
                </p>
              )}
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-amber-400" role="alert">
                {errorMsg}
              </p>
            )}

            {infoMsg && (
              <p className="text-xs font-medium text-[#00ff66]" role="status">
                {infoMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 bg-[#00ff66] text-[#121416] font-semibold text-sm rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? t('auth.loginSubmitting') : t('auth.loginTitle')}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
            {t('auth.noAccount')}{' '}
            <a
              href="#kayit-ol"
              onClick={handleRegisterClick}
              className="font-semibold text-[#00ff66] hover:underline"
            >
              {t('auth.registerLink')}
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
