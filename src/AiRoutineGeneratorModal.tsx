import React, { useState, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  Sparkles,
  Dumbbell,
  Clock,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Send,
  Layers,
  Lock,
  LogIn,
  UserPlus,
  ShieldCheck,
  Check,
  Copy,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

interface GeneratedExercise {
  name: string;
  targetMuscle: string;
  sets: string;
  howTo: string;
  safetyTip: string;
}

interface GeneratedWorkoutPlan {
  title: string;
  category: 'Kuvvet' | 'Kardiyo' | 'Isınma' | 'Esneklik';
  durationMin: number;
  targetDays: number;
  level: string;
  description: string;
  warmupTip: string;
  cooldownTip: string;
  equipments: string[];
  exercises: GeneratedExercise[];
  steps: string[];
}

interface DailyQuota {
  dailyLimit: number;
  usedToday: number;
  remaining: number;
  isLimitReached?: boolean;
}

interface AiRoutineGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  defaultGoal?: 'baslangic' | 'kilo-verme' | 'kas-gelistirme' | 'form-koruma';
  defaultLevel?: 'Başlangıç' | 'Orta' | 'İleri';
  onUseInShare?: (plan: GeneratedWorkoutPlan) => void;
  onSaveSuccess?: () => void;
  onGoToLogin?: () => void;
  onGoToRegister?: () => void;
}

export default function AiRoutineGeneratorModal({
  isOpen,
  onClose,
  currentUser,
  defaultGoal = 'baslangic',
  defaultLevel = 'Başlangıç',
  onUseInShare,
  onSaveSuccess,
  onGoToLogin,
  onGoToRegister,
}: AiRoutineGeneratorModalProps) {
  const [goal, setGoal] = useState<'baslangic' | 'kilo-verme' | 'kas-gelistirme' | 'form-koruma'>(defaultGoal);
  const [level, setLevel] = useState<'Başlangıç' | 'Orta' | 'İleri'>(defaultLevel);
  const [durationMin, setDurationMin] = useState<number>(45);
  const [targetDays, setTargetDays] = useState<number>(3);
  const [focusArea, setFocusArea] = useState<string>('Tüm Vücut');
  const [extraNotes, setExtraNotes] = useState<string>('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [generatedPlan, setGeneratedPlan] = useState<GeneratedWorkoutPlan | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copiedPlan, setCopiedPlan] = useState(false);

  // Günlük istek kotası (en fazla 20 istek/gün)
  const [quota, setQuota] = useState<DailyQuota>({
    dailyLimit: 20,
    usedToday: 0,
    remaining: 20,
    isLimitReached: false,
  });
  const [isQuotaLoading, setIsQuotaLoading] = useState(false);

  // Modal her açıldığında veya kullanıcı değiştiğinde güncel kotayı sunucudan çek
  useEffect(() => {
    if (!isOpen || !currentUser) return;
    let isMounted = true;
    setIsQuotaLoading(true);

    currentUser
      .getIdToken()
      .then((token) =>
        fetch('/api/ai/usage-status', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
      )
      .then((res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (isMounted && data) {
          setQuota({
            dailyLimit: data.dailyLimit ?? 20,
            usedToday: data.usedToday ?? 0,
            remaining: data.remaining ?? 0,
            isLimitReached: (data.remaining ?? 0) <= 0 || !!data.isLimitReached,
          });
        }
      })
      .catch((err) => {
        console.warn('Kota bilgisi alınırken hata oluştu:', err);
      })
      .finally(() => {
        if (isMounted) setIsQuotaLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const isLimitReached = quota.remaining <= 0 || quota.usedToday >= quota.dailyLimit;

  const handleGenerate = async () => {
    if (!currentUser) {
      setErrorMsg('Yapay zekâ özelliğini kullanmak için lütfen önce üye girişi yapın.');
      return;
    }

    if (isLimitReached) {
      setErrorMsg(
        'Günlük 20 olan yapay zekâ istek hakkınız dolmuştur. Yeni haklarınız yarın (00:00) sıfırlanacaktır.'
      );
      return;
    }

    setIsLoading(true);
    setErrorMsg('');
    setSavedSuccess(false);

    try {
      const idToken = await currentUser.getIdToken();
      const response = await fetch('/api/ai/generate-routine', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          goal,
          level,
          durationMin: Number(durationMin) || 45,
          targetDays: Number(targetDays) || 3,
          focusArea,
          extraNotes: extraNotes.trim(),
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        throw new Error(
          data.error || 'Yapay zekâ özelliğini kullanabilmek için lütfen giriş yapın.'
        );
      }

      if (response.status === 429) {
        setQuota((prev) => ({
          ...prev,
          usedToday: prev.dailyLimit,
          remaining: 0,
          isLimitReached: true,
        }));
        throw new Error(
          data.error ||
            'Günlük 20 olan yapay zekâ istek hakkınız dolmuştur. Yeni haklarınız yarın sıfırlanacaktır.'
        );
      }

      if (!response.ok || !data.plan) {
        throw new Error(data.error || 'Antrenman planı oluşturulamadı.');
      }

      setGeneratedPlan(data.plan);

      // Sunucudan gelen güncel kullanım bilgisini işle
      if (data.usage) {
        setQuota({
          dailyLimit: data.usage.dailyLimit ?? 20,
          usedToday: data.usage.usedToday ?? quota.usedToday + 1,
          remaining: data.usage.remaining ?? Math.max(0, quota.remaining - 1),
          isLimitReached: (data.usage.remaining ?? 0) <= 0,
        });
      } else {
        setQuota((prev) => {
          const nextUsed = prev.usedToday + 1;
          const nextRemaining = Math.max(0, prev.dailyLimit - nextUsed);
          return {
            ...prev,
            usedToday: nextUsed,
            remaining: nextRemaining,
            isLimitReached: nextRemaining <= 0,
          };
        });
      }
    } catch (err: unknown) {
      console.error('Yapay zekâ plan üretim hatası:', err);
      const msg = err instanceof Error ? err.message : 'Plan oluşturulurken bir hata oluştu.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveToDrafts = async () => {
    if (!currentUser || !generatedPlan) return;
    setIsSaving(true);
    setErrorMsg('');

    const routineId = `routine_${Date.now()}`;
    const docPath = `sharedRoutines/${routineId}`;
    const authorName = currentUser.displayName || currentUser.email?.split('@')[0] || 'Üye';

    try {
      await setDoc(doc(db, 'sharedRoutines', routineId), {
        userId: currentUser.uid,
        authorName: authorName.slice(0, 100),
        title: generatedPlan.title.slice(0, 120),
        durationMin: Number(generatedPlan.durationMin) || 45,
        targetDays: Number(generatedPlan.targetDays) || 3,
        category: generatedPlan.category || 'Kuvvet',
        equipments: generatedPlan.equipments.slice(0, 30),
        steps: generatedPlan.steps.slice(0, 30),
        status: 'taslak',
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSavedSuccess(true);
      if (onSaveSuccess) onSaveSuccess();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendToShare = () => {
    if (!generatedPlan) return;
    if (onUseInShare) {
      onUseInShare(generatedPlan);
    }
    onClose();
  };

  const handleCopyPlan = () => {
    if (!generatedPlan) return;
    const exercisesText = (generatedPlan.exercises || [])
      .map(
        (ex, i) =>
          `${i + 1}. ${ex.name} (${ex.sets})\n   • Hedef: ${ex.targetMuscle}\n   • Nasıl Yapılır: ${ex.howTo}\n   • Güvenlik: ${ex.safetyTip}`
      )
      .join('\n\n');

    const equipmentsText = (generatedPlan.equipments || []).map((eq) => `• ${eq}`).join('\n');
    const stepsText = (generatedPlan.steps || []).join('\n');

    const textToCopy = `🏋️ ${generatedPlan.title}
Kategori: ${generatedPlan.category} · Seviye: ${generatedPlan.level}
⏱️ Süre: ${generatedPlan.durationMin} dakika · 📅 Haftalık: ${generatedPlan.targetDays} gün

Açıklama:
${generatedPlan.description}

Kullanılacak Salon İstasyonları:
${equipmentsText}

Egzersizler:
${exercisesText}

Uygulama Adımları:
${stepsText}

🔥 Isınma: ${generatedPlan.warmupTip}
🧘 Soğuma: ${generatedPlan.cooldownTip}

📍 Akın Fitness Salonu Akıllı Antrenman Planı Rehberi`;

    navigator.clipboard.writeText(textToCopy);
    setCopiedPlan(true);
    setTimeout(() => setCopiedPlan(false), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl bg-[#1a1d20] border border-white/10 rounded-2xl shadow-2xl p-6 sm:p-8 my-8 text-[#e2e8f0]">
        {/* Header */}
        <div className="flex items-start justify-between pb-5 border-b border-white/[0.08] mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00ff66]/15 border border-[#00ff66]/30 flex items-center justify-center text-[#00ff66] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#e2e8f0]">
                  Akıllı Antrenman Planı Asistanı
                </h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/30 uppercase tracking-wider">
                  Yapay Zekâ
                </span>
                {currentUser && (
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border transition-colors ${
                      isLimitReached
                        ? 'bg-red-500/15 text-red-400 border-red-500/30'
                        : quota.remaining <= 3
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-[#00ff66]/10 text-[#00ff66] border-[#00ff66]/30'
                    }`}
                  >
                    {isQuotaLoading
                      ? 'Haklar yükleniyor...'
                      : isLimitReached
                      ? 'Günlük Sınır Doldu (20/20)'
                      : `Günlük Hak: ${quota.remaining} / ${quota.dailyLimit} kaldı`}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
                Hedefine ve salonumuzun donanımına göre sana özel rotanı saniyeler içinde hazırla.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label="Kapat"
          >
            ✕
          </button>
        </div>

        {/* Durum 1: Giriş Yapmamış Kullanıcı (Sadece Üyeler Kullanabilir) */}
        {!currentUser ? (
          <div className="py-8 px-4 text-center space-y-6 animate-in fade-in duration-200">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00ff66]/10 border border-[#00ff66]/25 flex items-center justify-center text-[#00ff66]">
              <Lock className="w-8 h-8" />
            </div>

            <div className="max-w-md mx-auto space-y-2">
              <h4 className="font-display text-2xl font-bold text-[#e2e8f0]">
                Yalnızca Giriş Yapmış Üyelere Özel
              </h4>
              <p className="text-sm text-[#94a3b8] leading-relaxed">
                Akıllı Antrenman Planı Asistanı sadece kayıtlı ve giriş yapmış üyelerimiz
                tarafından kullanılabilir. Salonumuzun modern aletlerine tam uyumlu, kişiye özel
                rotanızı oluşturmak için lütfen üye girişi yapın.
              </p>
            </div>

            {/* Üyelik Avantajları Kartı */}
            <div className="max-w-md mx-auto p-4 rounded-xl bg-[#121416] border border-white/10 text-left space-y-2.5 text-xs text-[#cbd5e1]">
              <div className="flex items-center gap-2 text-[#00ff66] font-semibold text-xs">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Üye Olarak Neler Kazanırsınız?</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#00ff66] shrink-0 mt-0.5" />
                <span>Kullanıcı başına günde <strong>en fazla 20 kişiselleştirilmiş istek</strong> hakkı</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#00ff66] shrink-0 mt-0.5" />
                <span>Salondaki kablo istasyonları ve biyomekanik aletlerle doğrudan uyumlu rotalar</span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#00ff66] shrink-0 mt-0.5" />
                <span>Oluşturulan antrenmanı tek tıkla taslak olarak saklama veya toplulukla paylaşma</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 max-w-md mx-auto">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onGoToLogin) onGoToLogin();
                }}
                className="w-full sm:w-1/2 py-3 px-5 rounded-xl font-semibold text-sm bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#00ff66]/15"
              >
                <LogIn className="w-4 h-4" />
                <span>Giriş Yap</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onGoToRegister) onGoToRegister();
                }}
                className="w-full sm:w-1/2 py-3 px-5 rounded-xl font-semibold text-sm bg-white/[0.06] border border-white/10 text-[#e2e8f0] hover:bg-white/[0.1] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-[#00ff66]" />
                <span>Ücretsiz Kayıt Ol</span>
              </button>
            </div>
          </div>
        ) : (
          /* Durum 2: Giriş Yapmış Kullanıcı (Form & Kota Yönetimi) */
          <>
            {/* Günlük Kota Sınırı Uyarısı (20/20) */}
            {isLimitReached && (
              <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 animate-in fade-in duration-200">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
                  <div className="text-xs sm:text-sm space-y-1">
                    <p className="font-bold text-amber-200">
                      Günlük yapay zekâ istek sınırınıza (20/20) ulaştınız.
                    </p>
                    <p className="text-amber-300/90 leading-relaxed">
                      Sistem adil kullanım politikamız gereğince üye başına günde en fazla 20 antrenman
                      rotası oluşturulabilir. Yeni 20 istek hakkınız yarın (gece yarısından sonra) otomatik
                      olarak sıfırlanacaktır. Bu sırada önceden kaydettiğiniz antrenmanlarınızı uygulayabilir
                      veya Keşfet bölümündeki salon rotalarını inceleyebilirsiniz.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Input Configuration Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              {/* Hedef */}
              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
                  Öncelikli Hedef
                </label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as any)}
                  className="w-full bg-[#121416] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                >
                  <option value="baslangic">Spora Yeni Başlıyorum (Temel Adaptasyon)</option>
                  <option value="kilo-verme">Yağ Yakımı & Kondisyon (Kalori/Kardiyo)</option>
                  <option value="kas-gelistirme">Kas Gelişimi & Kuvvet (Hipertrofi)</option>
                  <option value="form-koruma">Form Koruma & Zindelik (Tüm Vücut)</option>
                </select>
              </div>

              {/* Seviye */}
              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
                  Kondisyon Seviyesi
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Başlangıç', 'Orta', 'İleri'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLevel(lvl)}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                        level === lvl
                          ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                          : 'bg-[#121416] border-white/10 text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Süre */}
              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
                  Antrenman Süresi: <span className="text-[#00ff66] font-bold">{durationMin} dakika</span>
                </label>
                <input
                  type="range"
                  min={20}
                  max={90}
                  step={5}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Number(e.target.value))}
                  className="w-full accent-[#00ff66] bg-[#121416] rounded-lg h-2 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-[#94a3b8] mt-1">
                  <span>20 dk</span>
                  <span>45 dk</span>
                  <span>90 dk</span>
                </div>
              </div>

              {/* Odak Kas Grubu */}
              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
                  Odak Kas Grubu
                </label>
                <select
                  value={focusArea}
                  onChange={(e) => setFocusArea(e.target.value)}
                  className="w-full bg-[#121416] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-[#e2e8f0] focus:border-[#00ff66] focus:outline-none"
                >
                  <option value="Tüm Vücut (Full Body)">Tüm Vücut (Full Body)</option>
                  <option value="Göğüs ve Arka Kol (İtiş)">Göğüs & Arka Kol (İtiş)</option>
                  <option value="Sırt ve Ön Kol (Çekiş)">Sırt & Ön Kol (Çekiş)</option>
                  <option value="Bacak ve Kalça (Alt Gövde)">Bacak & Kalça (Alt Gövde)</option>
                  <option value="Omuz ve Karın / Core">Omuz & Karın / Core</option>
                  <option value="Kardiyo & Fonksiyonel Dayanıklılık">Kardiyo & Fonksiyonel Dayanıklılık</option>
                </select>
              </div>
            </div>

            {/* Ekstra Notlar */}
            <div className="mb-6">
              <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5 uppercase tracking-wider">
                Özel İstek / Kısıt (İsteğe Bağlı)
              </label>
              <input
                type="text"
                placeholder="Örn: Dizimde hafif hassasiyet var, serbest squat yerine makineleri tercih et"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                className="w-full bg-[#121416] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-[#e2e8f0] placeholder:text-[#64748b] focus:border-[#00ff66] focus:outline-none"
              />
            </div>

            {/* Action Button */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isLoading || isLimitReached}
                onClick={handleGenerate}
                className="flex-1 py-3 px-5 rounded-xl font-semibold text-sm bg-[#00ff66] text-[#121416] hover:bg-[#10b981] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#00ff66]/15"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Yapay zekâ salon rotasını planlıyor...</span>
                  </>
                ) : isLimitReached ? (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    <span>Günlük Sınır Doldu (20/20) · Yarın Sıfırlanır</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Akıllı Antrenman Planı Oluştur ({quota.remaining} Hak Kaldı)</span>
                  </>
                )}
              </button>
            </div>

            {/* Hata Mesajı */}
            {errorMsg && (
              <div className="mt-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Generated Plan Display */}
            {generatedPlan && (
              <div className="mt-6 pt-6 border-t border-white/[0.08] space-y-5 animate-in fade-in duration-300">
                <div className="p-5 rounded-xl bg-[#121416] border border-[#00ff66]/30">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/30 uppercase">
                      {generatedPlan.category} · {generatedPlan.level}
                    </span>
                    <div className="flex items-center gap-4 text-xs text-[#94a3b8]">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#00ff66]" />
                        <span>{generatedPlan.durationMin} dakika</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#00ff66]" />
                        <span>Haftada {generatedPlan.targetDays} Gün</span>
                      </span>
                    </div>
                  </div>

                  <h4 className="font-display text-2xl font-bold text-[#e2e8f0] mb-2">
                    {generatedPlan.title}
                  </h4>
                  <p className="text-sm text-[#94a3b8] leading-relaxed mb-4">
                    {generatedPlan.description}
                  </p>

                  {/* Ekipman Rozetleri */}
                  <div className="mb-4">
                    <p className="text-xs font-semibold text-[#94a3b8] mb-2 uppercase tracking-wider">
                      Salonda Kullanılacak İstasyonlar ({generatedPlan.equipments.length}):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {generatedPlan.equipments.map((eq, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 text-xs rounded-lg bg-white/[0.06] border border-white/10 text-[#e2e8f0] flex items-center gap-1.5"
                        >
                          <Dumbbell className="w-3 h-3 text-[#00ff66]" />
                          <span>{eq}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Egzersiz Listesi */}
                  <div className="space-y-3 mb-4">
                    <p className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider">
                      Sıralı Antrenman Aşamaları:
                    </p>
                    {generatedPlan.exercises?.map((ex, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg bg-[#1a1d20] border border-white/[0.06] text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-sm font-semibold text-[#e2e8f0]">
                          <span className="flex items-center gap-2">
                            <span className="text-[#00ff66] font-bold tabular-nums">0{idx + 1}.</span>
                            <span>{ex.name}</span>
                          </span>
                          <span className="text-[#00ff66] text-xs bg-[#00ff66]/10 px-2 py-0.5 rounded">
                            {ex.sets}
                          </span>
                        </div>
                        <p className="text-[#94a3b8]">
                          <strong className="text-[#cbd5e1]">Nasıl Yapılır:</strong> {ex.howTo}
                        </p>
                        <p className="text-[#10b981]">
                          <strong>Güvenlik & Form:</strong> {ex.safetyTip}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Isınma & Soğuma İpuçları */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#94a3b8] pt-3 border-t border-white/[0.06]">
                    <div className="p-2.5 rounded bg-white/[0.03]">
                      <strong className="text-[#00ff66] block mb-1">🔥 Isınma:</strong>
                      {generatedPlan.warmupTip}
                    </div>
                    <div className="p-2.5 rounded bg-white/[0.03]">
                      <strong className="text-[#00ff66] block mb-1">🧘 Soğuma / Esneme:</strong>
                      {generatedPlan.cooldownTip}
                    </div>
                  </div>
                </div>

                {/* Kaydetme ve Aktarma Butonları */}
                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isSaving || savedSuccess}
                    onClick={handleSaveToDrafts}
                    className="w-full sm:w-auto flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-[#1a1d20] border border-[#00ff66]/40 text-[#00ff66] hover:bg-[#00ff66]/10 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {savedSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#00ff66]" />
                        <span>Antrenmanlarıma Taslak Olarak Eklendi!</span>
                      </>
                    ) : isSaving ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Kaydediliyor...</span>
                      </>
                    ) : (
                      <>
                        <Layers className="w-4 h-4" />
                        <span>Antrenmanlarım'a Taslak Olarak Ekle</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyPlan}
                    className="w-full sm:w-auto py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-white/[0.06] border border-white/10 text-[#e2e8f0] hover:bg-white/[0.1] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    title="Antrenman planını metin olarak panoya kopyala"
                  >
                    {copiedPlan ? (
                      <>
                        <Check className="w-4 h-4 text-[#00ff66]" />
                        <span className="text-[#00ff66]">Plan Kopyalandı!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-[#94a3b8]" />
                        <span>Planı Kopyala</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSendToShare}
                    className="w-full sm:w-auto py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Paylaşım Formuna Aktar</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
