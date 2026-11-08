import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { updateProfile } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Check, Trash2, Calendar, PlusCircle, Send, FileText } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';

type GoalId = 'baslangic' | 'kilo-verme' | 'kas-gelistirme' | 'form-koruma';
type LevelType = 'Başlangıç' | 'Orta' | 'İleri';
export type ContentStatus = 'taslak' | 'onay bekliyor' | 'yayında' | 'reddedildi';

interface UserProfileData {
  userId: string;
  displayName: string;
  rol?: 'kullanici' | 'yonetici';
  goal: GoalId;
  level: LevelType;
  heightCm: number;
  weightKg: number;
  weeklyDays: number;
}

interface AppointmentDoc {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  goal: GoalId;
  level: LevelType;
  preferredTime: string;
  status: ContentStatus;
}

interface WorkoutPlanDoc {
  id: string;
  userId: string;
  authorName: string;
  title: string;
  goal: GoalId;
  level: LevelType;
  equipmentSummary: string;
  notes: string;
  status: ContentStatus;
  createdAt?: unknown;
}

interface ProfilePageProps {
  user: User;
  onGoHome: () => void;
  onLogout: () => void;
  onProfileUpdated?: (goal: GoalId, level: LevelType) => void;
}

const GOAL_LABELS: Record<GoalId, string> = {
  baslangic: 'Spora Yeni Başlıyorum',
  'kilo-verme': 'Yağ Yakımı & Kondisyon',
  'kas-gelistirme': 'Kas Gelişimi & Kuvvet',
  'form-koruma': 'Form Koruma & Zindelik',
};

const STATUS_DESCRIPTIONS: Record<ContentStatus, string> = {
  taslak: 'Taslak (Sadece sen görebilirsin, üzerinde çalışabilirsin)',
  'onay bekliyor': 'Onay Bekliyor (Antrenör incelemesinde)',
  yayında: 'Yayında (Onaylandı ve toplulukta aktif)',
  reddedildi: 'Reddedildi (Form/güvenlik revizyonu gerekiyor)',
};

export default function ProfilePage({
  user,
  onGoHome,
  onLogout,
  onProfileUpdated,
}: ProfilePageProps) {
  const defaultName = user.displayName || user.email?.split('@')[0] || 'Üye';
  const [userRole, setUserRole] = useState<'kullanici' | 'yonetici'>('kullanici');
  const isCoachAdmin = userRole === 'yonetici' || user.email === 'akinozsoy33@gmail.com';

  const [displayName, setDisplayName] = useState(defaultName);
  const [goal, setGoal] = useState<GoalId>('baslangic');
  const [level, setLevel] = useState<LevelType>('Başlangıç');
  const [heightCm, setHeightCm] = useState<number>(175);
  const [weightKg, setWeightKg] = useState<number>(72);
  const [weeklyDays, setWeeklyDays] = useState<number>(3);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [appointments, setAppointments] = useState<AppointmentDoc[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(true);

  // Kişisel Antrenman Rotaları (WorkoutPlan - Kullanıcı İçerikleri)
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlanDoc[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [planTitle, setPlanTitle] = useState('');
  const [planEquipment, setPlanEquipment] = useState('');
  const [planNotes, setPlanNotes] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [planMessage, setPlanMessage] = useState('');

  // 1. Kullanıcı profilini Firestore'dan gerçek zamanlı dinle
  useEffect(() => {
    const profilePath = `users/${user.uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', user.uid),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfileData;
          if (data.displayName) setDisplayName(data.displayName);
          if (data.rol === 'yonetici' || data.rol === 'kullanici') {
            setUserRole(data.rol);
          } else {
            setUserRole('kullanici');
          }
          if (data.goal) setGoal(data.goal);
          if (data.level) setLevel(data.level);
          if (typeof data.heightCm === 'number') setHeightCm(data.heightCm);
          if (typeof data.weightKg === 'number') setWeightKg(data.weightKg);
          if (typeof data.weeklyDays === 'number') setWeeklyDays(data.weeklyDays);
        }
        setLoadingProfile(false);
      },
      (error) => {
        setLoadingProfile(false);
        handleFirestoreError(error, OperationType.GET, profilePath);
      }
    );

    return () => unsubscribe();
  }, [user.uid]);

  // 2. Kullanıcının ön kayıt / salon turu randevularını Firestore'dan dinle
  useEffect(() => {
    const appointmentsPath = `users/${user.uid}/appointments`;
    const q = query(
      collection(db, appointmentsPath),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: AppointmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<AppointmentDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        setAppointments(list);
        setLoadingAppointments(false);
      },
      (error) => {
        setLoadingAppointments(false);
        handleFirestoreError(error, OperationType.LIST, appointmentsPath);
      }
    );

    return () => unsubscribe();
  }, [user.uid]);

  // 3. Kullanıcının oluşturduğu antrenman programlarını (workoutPlans) dinle
  useEffect(() => {
    const plansPath = 'workoutPlans';
    const q = query(
      collection(db, plansPath),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: WorkoutPlanDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<WorkoutPlanDoc, 'id'>;
          list.push({ id: docSnap.id, ...data });
        });
        setWorkoutPlans(list);
        setLoadingPlans(false);
      },
      (error) => {
        setLoadingPlans(false);
        handleFirestoreError(error, OperationType.LIST, plansPath);
      }
    );

    return () => unsubscribe();
  }, [user.uid]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage('');
    setErrorMessage('');

    const trimmedName = displayName.trim().slice(0, 100);
    if (!trimmedName) {
      setErrorMessage('Ad alanı boş bırakılamaz.');
      return;
    }

    const safeHeight = Math.min(300, Math.max(0, Number(heightCm) || 0));
    const safeWeight = Math.min(400, Math.max(0, Number(weightKg) || 0));
    const safeWeeklyDays = Math.min(7, Math.max(1, Number(weeklyDays) || 3));

    setSavingProfile(true);
    const profilePath = `users/${user.uid}`;
    try {
      await setDoc(doc(db, 'users', user.uid), {
        userId: user.uid,
        displayName: trimmedName,
        rol: userRole,
        goal,
        level,
        heightCm: safeHeight,
        weightKg: safeWeight,
        weeklyDays: safeWeeklyDays,
        updatedAt: serverTimestamp(),
      });

      if (user.displayName !== trimmedName) {
        await updateProfile(user, { displayName: trimmedName });
      }

      if (onProfileUpdated) {
        onProfileUpdated(goal, level);
      }

      setSaveMessage('Profil bilgilerin ve antrenman hedefin veritabanına kaydedildi.');
      setTimeout(() => setSaveMessage(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateWorkoutPlan = async (initialStatus: 'taslak' | 'onay bekliyor') => {
    setPlanMessage('');
    const trimmedTitle = planTitle.trim().slice(0, 120);
    const trimmedEquip = planEquipment.trim().slice(0, 400);
    const trimmedNotes = planNotes.trim().slice(0, 500);

    if (trimmedTitle.length < 2 || trimmedEquip.length < 2) {
      setPlanMessage('Lütfen program başlığı ve kullanılacak aletler alanlarını doldurun.');
      return;
    }

    setSavingPlan(true);
    const planId = `plan_${Date.now()}`;
    const docPath = `workoutPlans/${planId}`;
    try {
      await setDoc(doc(db, 'workoutPlans', planId), {
        userId: user.uid,
        authorName: (displayName.trim() || defaultName).slice(0, 100),
        title: trimmedTitle,
        goal,
        level,
        equipmentSummary: trimmedEquip,
        notes: trimmedNotes,
        status: initialStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPlanTitle('');
      setPlanEquipment('');
      setPlanNotes('');
      setPlanMessage(
        initialStatus === 'taslak'
          ? 'Antrenman rotası "taslak" olarak kaydedildi.'
          : 'Antrenman rotası "onay bekliyor" durumuyla antrenör onayına gönderildi.'
      );
      setTimeout(() => setPlanMessage(''), 4000);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleUpdatePlanStatus = async (plan: WorkoutPlanDoc, newStatus: ContentStatus) => {
    const docPath = `workoutPlans/${plan.id}`;
    try {
      await updateDoc(doc(db, 'workoutPlans', plan.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  };

  const handleDeleteWorkoutPlan = async (planId: string) => {
    const docPath = `workoutPlans/${planId}`;
    try {
      await deleteDoc(doc(db, 'workoutPlans', planId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    const docPath = `users/${user.uid}/appointments/${appointmentId}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'appointments', appointmentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[1200px] mx-auto px-6 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              Üye Hesap ve Antrenman Profili
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              Profilim
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Kişisel ölçülerini, antrenman içeriklerini (taslak, onay bekliyor, yayında, reddedildi) ve randevularını buradan yönetebilirsin.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={onGoHome}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ana Sayfaya Dön
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 text-xs font-semibold text-[#121416] bg-[#00ff66] rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap"
            >
              Çıkış
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sol Sütun: Kişisel Profil & Hedef Formu */}
          <div className="lg:col-span-7 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
            <h2 className="text-lg font-semibold text-[#e2e8f0] mb-1">
              Kişisel Bilgiler ve Antrenman Hedefi
            </h2>
            <p className="text-xs text-[#94a3b8] mb-6">
              Burada kaydettiğin hedef ve seviye seçimi ana sayfadaki alet rehberini otomatik olarak kişiselleştirir.
            </p>

            {loadingProfile ? (
              <div className="py-8 text-sm text-[#94a3b8]">
                Profil bilgileri yükleniyor...
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="block text-xs font-medium text-[#e2e8f0] mb-2"
                    >
                      Ad Soyad
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={100}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="block text-xs font-medium text-[#94a3b8] mb-2"
                    >
                      Kayıtlı E-posta
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      disabled
                      value={user.email || ''}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416]/60 border border-white/[0.06] text-[#94a3b8] text-sm cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-role"
                      className="block text-xs font-medium text-[#94a3b8] mb-2"
                    >
                      Rol (Değiştirilemez)
                    </label>
                    <input
                      id="profile-role"
                      type="text"
                      disabled
                      value={userRole}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416]/60 border border-white/[0.06] text-[#00ff66] font-semibold text-sm cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="profile-goal"
                      className="block text-xs font-medium text-[#e2e8f0] mb-2"
                    >
                      Öncelikli Spor Hedefin
                    </label>
                    <select
                      id="profile-goal"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value as GoalId)}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                    >
                      <option value="baslangic">Spora Yeni Başlıyorum</option>
                      <option value="kilo-verme">Yağ Yakımı & Kondisyon</option>
                      <option value="kas-gelistirme">Kas Gelişimi & Kuvvet</option>
                      <option value="form-koruma">Form Koruma & Zindelik</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-level"
                      className="block text-xs font-medium text-[#e2e8f0] mb-2"
                    >
                      Fitness Deneyim Seviyen
                    </label>
                    <select
                      id="profile-level"
                      value={level}
                      onChange={(e) => setLevel(e.target.value as LevelType)}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                    >
                      <option value="Başlangıç">Başlangıç</option>
                      <option value="Orta">Orta</option>
                      <option value="İleri">İleri</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label
                      htmlFor="profile-height"
                      className="block text-xs font-medium text-[#e2e8f0] mb-2"
                    >
                      Boy (cm)
                    </label>
                    <input
                      id="profile-height"
                      type="number"
                      min={100}
                      max={250}
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-weight"
                      className="block text-xs font-medium text-[#e2e8f0] mb-2"
                    >
                      Kilo (kg)
                    </label>
                    <input
                      id="profile-weight"
                      type="number"
                      min={30}
                      max={250}
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-days"
                      className="block text-xs font-medium text-[#e2e8f0] mb-2"
                    >
                      Haftalık Antrenman (Gün)
                    </label>
                    <select
                      id="profile-days"
                      value={weeklyDays}
                      onChange={(e) => setWeeklyDays(Number(e.target.value))}
                      className="w-full px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <option key={d} value={d}>
                          Haftada {d} Gün
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {errorMessage && (
                  <p className="text-xs font-medium text-amber-400">
                    {errorMessage}
                  </p>
                )}

                {saveMessage && (
                  <div className="p-3 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs text-[#00ff66] flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{saveMessage}</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-6 py-3 bg-[#00ff66] text-[#121416] font-semibold text-sm rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? 'Kaydediliyor...' : 'Profil Bilgilerimi Kaydet'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Sağ Sütun: Kayıtlı Ön Kayıt ve Salon Turu Randevuları */}
          <div className="lg:col-span-5 bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="text-lg font-semibold text-[#e2e8f0]">
                Salon Tanıtım Randevularım
              </h2>
              <Calendar className="w-4 h-4 text-[#00ff66]" />
            </div>
            <p className="text-xs text-[#94a3b8] mb-6">
              Ön kayıt formundan oluşturduğun randevu talepleri ve onay durumları burada listelenir.
            </p>

            {loadingAppointments ? (
              <div className="py-6 text-sm text-[#94a3b8]">
                Randevular yükleniyor...
              </div>
            ) : appointments.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#121416] border border-white/[0.06] text-center space-y-3">
                <p className="text-sm text-[#94a3b8]">
                  Henüz kayıtlı bir salon tanıtım randevun bulunmuyor.
                </p>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="text-xs font-semibold text-[#00ff66] hover:underline cursor-pointer"
                >
                  Ana Sayfadan Randevu Oluştur
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {appointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="p-4 rounded-xl bg-[#121416] border border-white/[0.08] flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-medium text-[#00ff66]">
                          Durum: {apt.status} · {apt.preferredTime}
                        </span>
                        <h3 className="text-sm font-semibold text-[#e2e8f0] mt-0.5">
                          {GOAL_LABELS[apt.goal] || apt.goal} ({apt.level})
                        </h3>
                        <p className="text-xs text-[#94a3b8] mt-1 tabular-nums">
                          {apt.fullName} · {apt.phone}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCancelAppointment(apt.id)}
                        className="text-xs text-[#94a3b8] hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer shrink-0"
                        title="Randevuyu Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Sil</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Alt Bölüm: Kullanıcı İçerikleri - Kişisel Antrenman Rotası Oluşturma ve Durum Yönetimi */}
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7">
          <div className="mb-6 border-b border-white/[0.08] pb-4">
            <p className="text-xs font-medium text-[#00ff66] mb-1">
              Kullanıcı İçerikleri · Durum Akışı (taslak · onay bekliyor · yayında · reddedildi)
            </p>
            <h2 className="text-xl font-bold text-[#e2e8f0]">
              Kişisel Antrenman Rotalarım ve Programlarım
            </h2>
            <p className="text-xs text-[#94a3b8] mt-1">
              Kendi antrenman rotanı önce <strong>taslak</strong> olarak kaydedebilir, hazır olduğunda antrenör kontrolü için <strong>onay bekliyor</strong> durumuna gönderebilirsin. Onaylanan rotalar <strong>yayında</strong> olarak işaretlenir.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Yeni Antrenman Rotası Ekleme Formu */}
            <div className="lg:col-span-5 bg-[#121416] border border-white/[0.08] rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-[#e2e8f0] flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-[#00ff66]" />
                <span>Yeni Antrenman Rotası Oluştur</span>
              </h3>

              <div>
                <label
                  htmlFor="plan-title"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  Program Başlığı *
                </label>
                <input
                  id="plan-title"
                  type="text"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Örn: 45 Dakika Üst Gövde & Kardiyo Akışı"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-equipment"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  Kullanılacak Aletler ve Set Düzeni *
                </label>
                <textarea
                  id="plan-equipment"
                  rows={3}
                  value={planEquipment}
                  onChange={(e) => setPlanEquipment(e.target.value)}
                  maxLength={400}
                  placeholder="Örn: 1. Eğimli Koşu Bandı (10 dk) - 2. Chest Press (3x12) - 3. Kablo İstasyonu (3x12)"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-notes"
                  className="block text-xs font-medium text-[#e2e8f0] mb-1.5"
                >
                  Antrenman Notu (İsteğe Bağlı)
                </label>
                <input
                  id="plan-notes"
                  type="text"
                  value={planNotes}
                  onChange={(e) => setPlanNotes(e.target.value)}
                  maxLength={500}
                  placeholder="Örn: Dinlenme süreleri 60 saniye tutulmalı."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              {planMessage && (
                <p className="text-xs font-medium text-[#00ff66]">{planMessage}</p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingPlan}
                  onClick={() => handleCreateWorkoutPlan('taslak')}
                  className="px-4 py-2.5 bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.12] hover:border-[#00ff66] text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Taslak Olarak Kaydet</span>
                </button>

                <button
                  type="button"
                  disabled={savingPlan}
                  onClick={() => handleCreateWorkoutPlan('onay bekliyor')}
                  className="px-4 py-2.5 bg-[#00ff66] text-[#121416] hover:bg-[#10b981] text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Antrenör Onayına Gönder</span>
                </button>
              </div>
            </div>

            {/* Kullanıcının Kayıtlı Antrenman Rotaları Listesi */}
            <div className="lg:col-span-7 space-y-4">
              {loadingPlans ? (
                <div className="p-6 text-sm text-[#94a3b8]">
                  Antrenman programların yükleniyor...
                </div>
              ) : workoutPlans.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#121416] border border-white/[0.06] text-center space-y-2">
                  <p className="text-sm font-medium text-[#e2e8f0]">
                    Henüz oluşturduğun bir antrenman rotası yok.
                  </p>
                  <p className="text-xs text-[#94a3b8]">
                    Sol taraftaki formu kullanarak kendi antrenman programını taslak olarak kaydedebilir veya antrenör onayına gönderebilirsin.
                  </p>
                </div>
              ) : (
                workoutPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="p-5 rounded-xl bg-[#121416] border border-white/[0.08] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-medium text-[#00ff66]">
                          Durum: {plan.status} · {GOAL_LABELS[plan.goal]} · {plan.level}
                        </div>
                        <h4 className="text-base font-semibold text-[#e2e8f0] mt-1">
                          {plan.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteWorkoutPlan(plan.id)}
                        className="text-xs text-[#94a3b8] hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Sil</span>
                      </button>
                    </div>

                    <p className="text-xs sm:text-sm text-[#e2e8f0]/90 leading-relaxed">
                      {plan.equipmentSummary}
                    </p>

                    {plan.notes && (
                      <p className="text-xs text-[#94a3b8]">
                        Not: {plan.notes}
                      </p>
                    )}

                    <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[#94a3b8]">
                        {STATUS_DESCRIPTIONS[plan.status]}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {plan.status === 'taslak' && (
                          <button
                            type="button"
                            onClick={() => handleUpdatePlanStatus(plan, 'onay bekliyor')}
                            className="px-3 py-1.5 bg-[#00ff66] text-[#121416] text-xs font-semibold rounded-md hover:bg-[#10b981] transition-colors cursor-pointer"
                          >
                            Onaya Gönder
                          </button>
                        )}

                        {plan.status === 'reddedildi' && (
                          <button
                            type="button"
                            onClick={() => handleUpdatePlanStatus(plan, 'taslak')}
                            className="px-3 py-1.5 bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.12] text-xs font-semibold rounded-md hover:border-[#00ff66] transition-colors cursor-pointer"
                          >
                            Taslağa Çek & Düzenle
                          </button>
                        )}

                        {/* Eğitmen / Admin veya Durum Test Kontrolleri */}
                        {isCoachAdmin && (
                          <>
                            {plan.status !== 'yayında' && (
                              <button
                                type="button"
                                onClick={() => handleUpdatePlanStatus(plan, 'yayında')}
                                className="px-3 py-1.5 bg-emerald-500/20 text-[#00ff66] border border-[#00ff66]/40 text-xs font-semibold rounded-md hover:bg-emerald-500/30 transition-colors cursor-pointer"
                              >
                                Yayınla (Eğitmen Onayı)
                              </button>
                            )}
                            {plan.status !== 'reddedildi' && (
                              <button
                                type="button"
                                onClick={() => handleUpdatePlanStatus(plan, 'reddedildi')}
                                className="px-3 py-1.5 bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-semibold rounded-md hover:bg-amber-500/25 transition-colors cursor-pointer"
                              >
                                Reddet
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
