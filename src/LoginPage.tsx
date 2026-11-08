import React, { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Eye, EyeOff } from 'lucide-react';
import { auth } from './firebase';

interface LoginPageProps {
  onSuccess: () => void;
  onGoToRegister: () => void;
  onForgotPassword?: () => void;
}

export default function LoginPage({
  onSuccess,
  onGoToRegister,
  onForgotPassword,
}: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Lütfen e-posta adresinizi ve şifrenizi girin.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      onSuccess();
    } catch (err: unknown) {
      const fbErr = err as { code?: string };
      if (
        fbErr.code === 'auth/invalid-credential' ||
        fbErr.code === 'auth/user-not-found' ||
        fbErr.code === 'auth/wrong-password'
      ) {
        setErrorMsg('E-posta veya şifre hatalı. Lütfen bilgilerinizi kontrol ediniz.');
      } else if (fbErr.code === 'auth/too-many-requests') {
        setErrorMsg('Çok fazla başarısız deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.');
      } else if (fbErr.code === 'auth/invalid-email') {
        setErrorMsg('Lütfen geçerli bir e-posta adresi girin.');
      } else {
        setErrorMsg('Giriş yapılırken bir sorun oluştu. Lütfen tekrar deneyin.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPasswordClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setErrorMsg('');
    if (onForgotPassword) {
      onForgotPassword();
    } else {
      setInfoMsg('Şifre sıfırlama bağlantısı için e-posta adresinizi girin.');
    }
  };

  const handleRegisterClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onGoToRegister();
  };

  return (
    <div className="min-h-screen bg-[#121416] text-[#e2e8f0] flex flex-col justify-between">
      <header className="border-b border-white/[0.08] bg-[#121416]/90 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-6 h-18 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onSuccess}
            className="font-display text-2xl font-bold tracking-wide text-[#e2e8f0] whitespace-nowrap shrink-0 cursor-pointer"
          >
            AKIN FİTNESS SALONU
          </button>

          <button
            type="button"
            onClick={onGoToRegister}
            className="text-sm font-medium text-[#94a3b8] hover:text-[#00ff66] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Kayıt ol
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              Akın Fitness Salonu Üyelik
            </p>
            <h1 className="font-display text-3xl font-bold text-[#e2e8f0] tracking-wide">
              Giriş yap
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Hesabına giriş yaparak kişisel antrenman rotana ve salon rehberine ulaş.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* E-posta Alanı */}
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                E-posta
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="ornek@eposta.com"
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
            </div>

            {/* Şifre Alanı */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-[#e2e8f0]"
                >
                  Şifre
                </label>
                <a
                  href="#sifremi-unuttum"
                  onClick={handleForgotPasswordClick}
                  className="text-xs font-medium text-[#00ff66] hover:underline"
                >
                  Şifremi unuttum
                </a>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Şifreniz"
                  className="w-full pl-4 pr-11 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#e2e8f0] p-1 cursor-pointer transition-colors"
                  aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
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
              {isSubmitting ? 'Giriş Yapılıyor...' : 'Giriş yap'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
            Hesabın yok mu?{' '}
            <a
              href="#kayit-ol"
              onClick={handleRegisterClick}
              className="font-semibold text-[#00ff66] hover:underline"
            >
              Kayıt ol
            </a>
          </div>
        </div>
      </main>

      <footer className="py-6 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
        © 2026 Akın Fitness Salonu. Tüm hakları saklıdır.
      </footer>
    </div>
  );
}
