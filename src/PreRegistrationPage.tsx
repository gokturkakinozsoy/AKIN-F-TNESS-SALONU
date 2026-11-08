import React, { useState, useEffect } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, ArrowLeft } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';

type GoalId = 'baslangic' | 'kilo-verme' | 'kas-gelistirme' | 'form-koruma';
type LevelType = 'Başlangıç' | 'Orta' | 'İleri';

const GOALS: { id: GoalId; label: string }[] = [
  { id: 'baslangic', label: 'Spora Yeni Başlıyorum' },
  { id: 'kilo-verme', label: 'Yağ Yakımı & Kondisyon' },
  { id: 'kas-gelistirme', label: 'Kas Gelişimi & Kuvvet' },
  { id: 'form-koruma', label: 'Form Koruma & Zindelik' },
];

interface PreRegistrationPageProps {
  currentUser: User | null;
  userRole?: 'kullanici' | 'yonetici';
  selectedGoal: GoalId;
  selectedLevel: LevelType;
  profileHeightCm: number;
  profileWeightKg: number;
  profileWeeklyDays: number;
  onSelectGoal: (goal: GoalId) => void;
  onSelectLevel: (level: LevelType) => void;
  onGoHome: () => void;
}

export default function PreRegistrationPage({
  currentUser,
  userRole = 'kullanici',
  selectedGoal,
  selectedLevel,
  profileHeightCm,
  profileWeightKg,
  profileWeeklyDays,
  onSelectGoal,
  onSelectLevel,
  onGoHome,
}: PreRegistrationPageProps) {
  const [fullName, setFullName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [preferredTime, setPreferredTime] = useState('Akşam (18:00 - 21:00)');
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [savingAppointment, setSavingAppointment] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (currentUser) {
      if (!fullName && currentUser.displayName) setFullName(currentUser.displayName);
      if (!email && currentUser.email) setEmail(currentUser.email);
    }
  }, [currentUser]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim().slice(0, 100);
    const trimmedPhone = phone.trim().slice(0, 30);
    const trimmedEmail = email.trim().slice(0, 120);

    if (!trimmedName || trimmedPhone.length < 5) {
      setFormError('Lütfen ad soyad ve geçerli bir telefon numarası girin.');
      return;
    }
    setFormError('');

    if (currentUser) {
      setSavingAppointment(true);
      const appointmentId = `apt_${Date.now()}`;
      const docPath = `users/${currentUser.uid}/appointments/${appointmentId}`;
      try {
        await setDoc(doc(db, 'users', currentUser.uid, 'appointments', appointmentId), {
          userId: currentUser.uid,
          fullName: trimmedName,
          phone: trimmedPhone,
          email: trimmedEmail,
          goal: selectedGoal,
          level: selectedLevel,
          preferredTime: preferredTime.slice(0, 60),
          status: 'onay bekliyor',
          createdAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'users', currentUser.uid), {
          userId: currentUser.uid,
          displayName: trimmedName,
          rol: userRole,
          goal: selectedGoal,
          level: selectedLevel,
          heightCm: profileHeightCm,
          weightKg: profileWeightKg,
          weeklyDays: profileWeeklyDays,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      } finally {
        setSavingAppointment(false);
      }
    }

    setFormSubmitted(true);
  };

  return (
    <section className="py-16 lg:py-20 flex-1 bg-[#121416]">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              Akın Fitness Salonu · Ön Kayıt ve Salon Turu
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              Ücretsiz Salon Turu ve Ön Kayıt Başvurusu
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Bilgilerini paylaş, eğitmenimiz seninle iletişime geçerek birebir salon tanıtımı ve ekipman deneme seansı planlasın.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoHome}
            className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ana Sayfaya Dön</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
            <p className="text-xs font-medium text-[#00ff66] mb-2">
              Nasıl İşliyor?
            </p>
            <h2 className="font-display text-2xl font-bold text-[#e2e8f0] tracking-wide mb-3">
              Spora Güvenle Başlaman İçin 3 Adım
            </h2>
            <p className="text-[#94a3b8] text-sm leading-relaxed mb-6">
              Ön kayıt formunu doldurduğunda ekibimiz seninle iletişime geçerek müsait olduğun bir gün için birebir salon tanıtımı ve ekipman deneme seansı planlar.
            </p>

            <div className="space-y-3 text-sm text-[#e2e8f0]/90 pt-4 border-t border-white/[0.08]">
              <p>1. Hedefini ve mevcut spor seviyeni paylaş</p>
              <p>2. Eğitmenimizle salonu ve aletleri yerinde incele</p>
              <p>3. Sana özel başlangıç rotanla güvenle spora başla</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 sm:p-9">
              {formSubmitted ? (
                <div className="py-8 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#00ff66]/15 text-[#00ff66] flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6" />
                  </div>
                  <h3 className="text-2xl font-bold text-[#e2e8f0]">
                    Ön Kayıt Talebin Alındı, {fullName}!
                  </h3>
                  <p className="text-[#94a3b8] text-sm sm:text-base max-w-md mx-auto">
                    Seçtiğin <strong className="text-[#e2e8f0]">{GOALS.find((g) => g.id === selectedGoal)?.label}</strong> hedefi ve <strong className="text-[#e2e8f0]">{selectedLevel}</strong> seviyesine uygun tanıtım seansını planlamak için <span className="tabular-nums text-[#e2e8f0]">{phone}</span> numarasından seninle iletişime geçeceğiz.
                  </p>
                  <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setFormSubmitted(false);
                        setPhone('');
                      }}
                      className="px-5 py-2.5 text-xs font-semibold bg-[#121416] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer"
                    >
                      Yeni Bir Başvuru Oluştur
                    </button>
                    <button
                      type="button"
                      onClick={onGoHome}
                      className="px-5 py-2.5 text-xs font-semibold bg-[#00ff66] text-[#121416] rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer"
                    >
                      Ana Sayfaya Dön
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="space-y-5" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="preReg-fullName"
                        className="block text-xs font-medium text-[#e2e8f0] mb-2"
                      >
                        Adınız ve Soyadınız *
                      </label>
                      <input
                        id="preReg-fullName"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Örn: Mert Demir"
                        className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="preReg-phone"
                        className="block text-xs font-medium text-[#e2e8f0] mb-2"
                      >
                        Telefon Numaranız *
                      </label>
                      <input
                        id="preReg-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="05XX XXX XX XX"
                        className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="preReg-goalSelect"
                        className="block text-xs font-medium text-[#e2e8f0] mb-2"
                      >
                        Öncelikli Spor Hedefiniz
                      </label>
                      <select
                        id="preReg-goalSelect"
                        value={selectedGoal}
                        onChange={(e) => onSelectGoal(e.target.value as GoalId)}
                        className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                      >
                        {GOALS.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="preReg-levelSelect"
                        className="block text-xs font-medium text-[#e2e8f0] mb-2"
                      >
                        Mevcut Deneyim Seviyeniz
                      </label>
                      <select
                        id="preReg-levelSelect"
                        value={selectedLevel}
                        onChange={(e) =>
                          onSelectLevel(e.target.value as LevelType)
                        }
                        className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                      >
                        <option value="Başlangıç">Başlangıç (İlk Kez / Yeni)</option>
                        <option value="Orta">Orta (Ara Sıra Spor Yapan)</option>
                        <option value="İleri">İleri (Düzenli Antrenman Yapan)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="preReg-email"
                        className="block text-xs font-medium text-[#e2e8f0] mb-2"
                      >
                        E-Posta Adresiniz (İsteğe Bağlı)
                      </label>
                      <input
                        id="preReg-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ornek@eposta.com"
                        className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="preReg-timeSelect"
                        className="block text-xs font-medium text-[#e2e8f0] mb-2"
                      >
                        Tercih Ettiğiniz Ziyaret Saati
                      </label>
                      <select
                        id="preReg-timeSelect"
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                      >
                        <option value="Sabah (08:00 - 12:00)">Sabah (08:00 - 12:00)</option>
                        <option value="Öğleden Sonra (12:00 - 18:00)">Öğleden Sonra (12:00 - 18:00)</option>
                        <option value="Akşam (18:00 - 21:00)">Akşam (18:00 - 21:00)</option>
                        <option value="Hafta Sonu">Hafta Sonu</option>
                      </select>
                    </div>
                  </div>

                  {formError && (
                    <p className="text-xs text-amber-400 font-medium">
                      {formError}
                    </p>
                  )}

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingAppointment}
                      className="w-full py-3.5 px-6 bg-[#00ff66] text-[#121416] font-semibold text-base rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {savingAppointment
                        ? 'Kaydediliyor...'
                        : 'Ön Kayıt Oluştur ve Tanıtım Randevusu Al'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
