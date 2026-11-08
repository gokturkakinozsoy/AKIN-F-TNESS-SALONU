import React, { useState } from 'react';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Eye, EyeOff } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

interface RegisterPageProps {
  onSuccess: () => void;
}

export default function RegisterPage({ onSuccess }: RegisterPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consent, setConsent] = useState(false);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [consentError, setConsentError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setNameError('');
    setEmailError('');
    setPasswordError('');
    setConsentError('');
    setGeneralError('');

    let hasError = false;

    if (!name.trim()) {
      setNameError('Ad zorunludur.');
      hasError = true;
    }

    if (!email.trim()) {
      setEmailError('E-posta zorunludur.');
      hasError = true;
    }

    if (!password) {
      setPasswordError('Şifre zorunludur.');
      hasError = true;
    } else if (password.length < 8) {
      setPasswordError('Şifre en az 8 karakter olmalı.');
      hasError = true;
    }

    if (!consent) {
      setConsentError('Devam etmek için onay kutusunu işaretleyin.');
      hasError = true;
    }

    if (hasError) {
      return;
    }

    setIsSubmitting(true);
    try {
      const trimmedName = name.trim().slice(0, 100);
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (userCredential.user) {
        await updateProfile(userCredential.user, {
          displayName: trimmedName,
        });
        try {
          await setDoc(doc(db, 'users', userCredential.user.uid), {
            userId: userCredential.user.uid,
            displayName: trimmedName,
            rol: 'kullanici',
            goal: 'baslangic',
            level: 'Başlangıç',
            heightCm: 175,
            weightKg: 72,
            weeklyDays: 3,
            updatedAt: serverTimestamp(),
          });
        } catch (dbErr) {
          handleFirestoreError(dbErr, OperationType.CREATE, `users/${userCredential.user.uid}`);
        }
      }
      onSuccess();
    } catch (err: unknown) {
      const firebaseError = err as { code?: string; message?: string };
      if (firebaseError.code === 'auth/email-already-in-use') {
        setEmailError('Bu e-postayla bir hesap var. Giriş yapın.');
      } else if (firebaseError.code === 'auth/weak-password') {
        setPasswordError('Şifre en az 8 karakter olmalı.');
      } else if (firebaseError.code === 'auth/operation-not-allowed') {
        setGeneralError(
          'Firebase konsolunda E-posta/Şifre ile giriş yöntemi henüz etkinleştirilmemiş. Lütfen Firebase Console > Authentication > Sign-in method bölümünden Email/Password sağlayıcısını etkinleştirin.'
        );
      } else {
        setGeneralError('Kayıt sırasında bir hata oluştu. Lütfen bilgilerinizi kontrol edin.');
      }
    } finally {
      setIsSubmitting(false);
    }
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
            onClick={onSuccess}
            className="text-sm font-medium text-[#94a3b8] hover:text-[#00ff66] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Ana Sayfaya Dön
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
              Kayıt ol
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Antrenman rotanı oluşturmak ve salon rehberine erişmek için hesabını oluştur.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Ad Alanı */}
            <div>
              <label
                htmlFor="register-name"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                Ad
              </label>
              <input
                id="register-name"
                name="name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError('');
                }}
                placeholder="Adınız"
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              {nameError && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            {/* E-posta Alanı */}
            <div>
              <label
                htmlFor="register-email"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                E-posta
              </label>
              <input
                id="register-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError('');
                }}
                placeholder="ornek@eposta.com"
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              {emailError && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {emailError}
                </p>
              )}
            </div>

            {/* Şifre Alanı */}
            <div>
              <label
                htmlFor="register-password"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                Şifre
              </label>
              <div className="relative">
                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="En az 8 karakter"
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
              {passwordError && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {passwordError}
                </p>
              )}
            </div>

            {/* Onay Kutusu (Baştan işaretli değil) */}
            <div>
              <label
                htmlFor="register-consent"
                className="flex items-start gap-3 cursor-pointer select-none"
              >
                <input
                  id="register-consent"
                  name="consent"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    if (consentError) setConsentError('');
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#121416] text-[#00ff66] focus:ring-[#00ff66] cursor-pointer shrink-0"
                />
                <span className="text-xs text-[#94a3b8] leading-relaxed">
                  Aydınlatma metnini okudum, bilgilerimin üyelik amacıyla işlenmesini onaylıyorum.
                </span>
              </label>
              {consentError && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {consentError}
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
              {isSubmitting ? 'Kayıt Yapılıyor...' : 'Kayıt ol'}
            </button>
          </form>
        </div>
      </main>

      <footer className="py-6 border-t border-white/[0.08] text-center text-xs text-[#94a3b8]">
        © 2026 Akın Fitness Salonu. Tüm hakları saklıdır.
      </footer>
    </div>
  );
}
