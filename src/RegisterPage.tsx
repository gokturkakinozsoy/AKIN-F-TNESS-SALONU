import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth, db } from './firebase';
import KvkkPolicyModal from './components/legal/KvkkPolicyModal';
import {
  RegisterFormSchema,
  type RegisterFormValues,
} from '../shared/schemas/workoutSchemas';
import { isVerifiedBootstrapAdminEmail } from '../shared/auth/bootstrapAdmin';

interface RegisterPageProps {
  onSuccess: () => void;
  onGoToLogin?: () => void;
  onGoHome?: () => void;
  onGoToKvkk?: () => void;
}

export default function RegisterPage({
  onSuccess,
  onGoToLogin,
  onGoHome,
  onGoToKvkk,
}: RegisterPageProps) {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const [showKvkkSummary, setShowKvkkSummary] = useState(false);
  const [generalError, setGeneralError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(RegisterFormSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      consent: false,
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setGeneralError('');
    try {
      const safeName = values.name.slice(0, 100);
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        values.email.trim(),
        values.password
      );
      if (userCredential.user) {
        const uid = userCredential.user.uid;
        await updateProfile(userCredential.user, {
          displayName: safeName,
        });
        if (!userCredential.user.emailVerified) {
          void sendEmailVerification(userCredential.user).catch(() => undefined);
        }
        const initialRole = isVerifiedBootstrapAdminEmail(
          userCredential.user.email,
          userCredential.user.emailVerified
        )
          ? 'yonetici'
          : 'kullanici';
        try {
          await Promise.all([
            setDoc(doc(db, 'userRoles', uid), {
              userId: uid,
              rol: initialRole,
              ...(initialRole === 'yonetici' ? { updatedBy: uid } : {}),
              updatedAt: serverTimestamp(),
            }),
            setDoc(doc(db, 'users', uid), {
              userId: uid,
              displayName: safeName,
              goal: 'baslangic',
              level: 'Başlangıç',
              heightCm: 175,
              weightKg: 72,
              weeklyDays: 3,
              kvkkConsent: true,
              kvkkConsentAt: serverTimestamp(),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          ]);
        } catch (dbErr) {
          console.warn('Initial user profile sync deferred:', dbErr);
        }
      }
      onSuccess();
    } catch (err: unknown) {
      const firebaseError = err as { code?: string };
      if (firebaseError.code === 'auth/email-already-in-use') {
        setError('email', {
          message: t('auth.emailAlreadyInUse'),
        });
      } else if (firebaseError.code === 'auth/invalid-email') {
        setError('email', {
          message: t('auth.invalidEmail'),
        });
      } else if (firebaseError.code === 'auth/weak-password') {
        setError('password', {
          message: t('auth.weakPassword'),
        });
      } else if (firebaseError.code === 'auth/network-request-failed') {
        setGeneralError(t('auth.registerNetworkError'));
      } else if (firebaseError.code === 'auth/operation-not-allowed') {
        setGeneralError(t('auth.operationNotAllowed'));
      } else {
        setGeneralError(t('auth.registerGenericError'));
      }
    }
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
            onClick={onGoHome || onSuccess}
            className="min-h-[40px] px-2 text-xs sm:text-sm font-medium text-[#94a3b8] hover:text-[#00ff66] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('common.backHome')}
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
              {t('auth.registerTitle')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('auth.registerSubtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="register-name"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('auth.fullNameLabel')}
              </label>
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                placeholder={t('auth.fullNamePlaceholder')}
                {...register('name')}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              {errors.name?.message && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('auth.email')}
              </label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                {...register('email')}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              {errors.email?.message && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="register-password"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                {t('auth.password')}
              </label>
              <div className="relative">
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('auth.passwordMinPlaceholder')}
                  {...register('password')}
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

            <div>
              <label
                htmlFor="register-consent"
                className="flex items-start gap-3 cursor-pointer select-none"
              >
                <input
                  id="register-consent"
                  type="checkbox"
                  {...register('consent')}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#121416] text-[#00ff66] focus:ring-[#00ff66] cursor-pointer shrink-0"
                />
                <span className="text-xs text-[#94a3b8] leading-relaxed">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowKvkkSummary(true);
                    }}
                    className="text-[#00ff66] font-medium hover:underline cursor-pointer"
                  >
                    {t('auth.kvkkConsentLink')}
                  </button>
                  {t('auth.kvkkConsentSuffix')}
                  {onGoToKvkk && (
                    <>
                      {' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          onGoToKvkk();
                        }}
                        className="text-[#cbd5e1] underline hover:text-[#00ff66] cursor-pointer"
                      >
                        {t('auth.kvkkFullTextLink')}
                      </button>
                    </>
                  )}
                </span>
              </label>

              {errors.consent?.message && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {errors.consent.message}
                </p>
              )}
            </div>

            {generalError && (
              <div
                className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 leading-relaxed"
                role="alert"
              >
                {generalError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 bg-[#00ff66] text-[#121416] font-semibold text-sm rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? t('auth.registerSubmitting') : t('auth.registerTitle')}
            </button>
          </form>

          {onGoToLogin && (
            <div className="mt-6 pt-5 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
              {t('auth.alreadyHaveAccount')}{' '}
              <button
                type="button"
                onClick={onGoToLogin}
                className="font-semibold text-[#00ff66] hover:underline cursor-pointer"
              >
                {t('common.loginLower')}
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="py-6 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
        {t('footer.copyright')}
      </footer>

      <KvkkPolicyModal
        isOpen={showKvkkSummary}
        onClose={() => setShowKvkkSummary(false)}
        onAccept={() => {
          setValue('consent', true, { shouldValidate: true });
        }}
      />
    </div>
  );
}
