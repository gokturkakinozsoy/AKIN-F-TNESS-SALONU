import React, { useState, useEffect } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Flame,
  HeartPulse,
  Dumbbell,
  Sparkles,
  Plus,
  X,
  Check,
  FileText,
  Send,
  ArrowLeft,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { SharedRoutineDoc, RoutineStatus } from './MyWorkoutsPage';
import AiRoutineGeneratorModal from './AiRoutineGeneratorModal';

type RoutineCategory = 'Isınma' | 'Kardiyo' | 'Kuvvet' | 'Esneklik';

const CATEGORIES: {
  id: RoutineCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Isınma', label: 'Isınma', icon: Flame },
  { id: 'Kardiyo', label: 'Kardiyo', icon: HeartPulse },
  { id: 'Kuvvet', label: 'Kuvvet', icon: Dumbbell },
  { id: 'Esneklik', label: 'Esneklik', icon: Sparkles },
];

interface ShareWorkoutPageProps {
  user: User;
  initialRoutine?: SharedRoutineDoc | null;
  onGoHome: () => void;
  onGoToMyWorkouts?: () => void;
}

export default function ShareWorkoutPage({
  user,
  initialRoutine = null,
  onGoHome,
  onGoToMyWorkouts,
}: ShareWorkoutPageProps) {
  const isEditing = Boolean(initialRoutine);

  const [title, setTitle] = useState(initialRoutine?.title ?? '');
  const [durationMin, setDurationMin] = useState<number>(
    initialRoutine?.durationMin ?? 45
  );
  const [targetDays, setTargetDays] = useState<number>(
    initialRoutine?.targetDays ?? 3
  );
  const [category, setCategory] = useState<RoutineCategory>(
    initialRoutine?.category ?? 'Kuvvet'
  );

  // Spor aletleri / ekipmanlar (etiket girişi, en az 2)
  const [equipments, setEquipments] = useState<string[]>(
    initialRoutine?.equipments?.length ? [...initialRoutine.equipments] : []
  );
  const [equipmentInput, setEquipmentInput] = useState('');

  // Uygulama adımları ("+ Adım ekle" ile çoğalan liste, en az 2)
  const [steps, setSteps] = useState<string[]>(
    initialRoutine?.steps && initialRoutine.steps.length >= 2
      ? [...initialRoutine.steps]
      : ['', '']
  );

  // Alan bazlı doğrulama mesajları
  const [titleError, setTitleError] = useState('');
  const [durationError, setDurationError] = useState('');
  const [equipmentsError, setEquipmentsError] = useState('');
  const [stepsError, setStepsError] = useState('');

  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  // Düzenlenen antrenman değişirse formu mevcut bilgilerle doldur
  useEffect(() => {
    if (initialRoutine) {
      setTitle(initialRoutine.title || '');
      setDurationMin(initialRoutine.durationMin || 45);
      setTargetDays(initialRoutine.targetDays || 3);
      setCategory(initialRoutine.category || 'Kuvvet');
      setEquipments(
        initialRoutine.equipments?.length ? [...initialRoutine.equipments] : []
      );
      setEquipmentInput('');
      setSteps(
        initialRoutine.steps && initialRoutine.steps.length >= 2
          ? [...initialRoutine.steps]
          : ['', '']
      );
      setTitleError('');
      setDurationError('');
      setEquipmentsError('');
      setStepsError('');
      setSuccessMessage('');
    } else {
      setTitle('');
      setDurationMin(45);
      setTargetDays(3);
      setCategory('Kuvvet');
      setEquipments([]);
      setEquipmentInput('');
      setSteps(['', '']);
      setTitleError('');
      setDurationError('');
      setEquipmentsError('');
      setStepsError('');
      setSuccessMessage('');
    }
  }, [initialRoutine]);

  const authorName =
    user.displayName || user.email?.split('@')[0] || 'Üye';

  const handleAddEquipmentTag = () => {
    const trimmed = equipmentInput.trim().slice(0, 100);
    if (!trimmed) return;
    if (!equipments.includes(trimmed) && equipments.length < 30) {
      const updated = [...equipments, trimmed];
      setEquipments(updated);
      if (updated.length >= 2) {
        setEquipmentsError('');
      }
    }
    setEquipmentInput('');
  };

  const handleEquipmentKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddEquipmentTag();
    }
  };

  const handleRemoveEquipmentTag = (tagToRemove: string) => {
    setEquipments(equipments.filter((t) => t !== tagToRemove));
  };

  const handleStepChange = (index: number, value: string) => {
    const next = [...steps];
    next[index] = value;
    setSteps(next);
    const filledCount = next.map((s) => s.trim()).filter(Boolean).length;
    if (filledCount >= 2) {
      setStepsError('');
    }
  };

  const handleAddStepField = () => {
    if (steps.length < 30) {
      setSteps([...steps, '']);
    }
  };

  const handleRemoveStepField = (index: number) => {
    if (steps.length <= 2) return;
    setSteps(steps.filter((_, i) => i !== index));
  };

  const handleSaveRoutine = async (requestedStatus: 'taslak' | 'onay bekliyor') => {
    setTitleError('');
    setDurationError('');
    setEquipmentsError('');
    setStepsError('');
    setSuccessMessage('');

    let hasError = false;

    const trimmedTitle = title.trim().slice(0, 120);
    if (!trimmedTitle) {
      setTitleError('Antrenman adı zorunludur.');
      hasError = true;
    }

    const numDuration = Number(durationMin);
    if (!numDuration || numDuration < 1 || numDuration > 600) {
      setDurationError('Süre 1 ile 600 dakika arasında olmalıdır.');
      hasError = true;
    }

    // Eğer kullanıcı kutuya yazıp Enter'a basmadıysa onu da etiketlere dahil etmeyi dene
    const pendingTag = equipmentInput.trim().slice(0, 100);
    const finalEquipments =
      pendingTag && !equipments.includes(pendingTag)
        ? [...equipments, pendingTag]
        : [...equipments];

    if (finalEquipments.length < 2) {
      setEquipmentsError('En az 2 spor aleti ekleyin.');
      hasError = true;
    } else if (pendingTag) {
      setEquipments(finalEquipments);
      setEquipmentInput('');
    }

    const validSteps = steps
      .map((s) => s.trim().slice(0, 300))
      .filter((s) => s.length > 0);

    if (validSteps.length < 2) {
      setStepsError('En az 2 adım yazın.');
      hasError = true;
    }

    if (hasError) {
      return;
    }

    const safeTargetDays = Math.min(30, Math.max(1, Number(targetDays) || 1));

    // Yayındaki veya reddedilmiş bir antrenman düzenlenip kaydedilince durumu tekrar "onay bekliyor" olsun
    const wasPublishedOrRejected =
      initialRoutine &&
      (initialRoutine.status === 'yayında' ||
        initialRoutine.status === 'reddedildi');

    const finalStatus: RoutineStatus = wasPublishedOrRejected
      ? 'onay bekliyor'
      : requestedStatus;

    setIsSubmitting(true);

    if (initialRoutine) {
      const docPath = `sharedRoutines/${initialRoutine.id}`;
      try {
        await updateDoc(doc(db, 'sharedRoutines', initialRoutine.id), {
          title: trimmedTitle,
          durationMin: numDuration,
          targetDays: safeTargetDays,
          category,
          equipments: finalEquipments.slice(0, 30),
          steps: validSteps.slice(0, 30),
          status: finalStatus,
          updatedAt: serverTimestamp(),
        });

        if (finalStatus === 'onay bekliyor') {
          setSuccessMessage('Antrenman programınız onaya gönderildi.');
        } else {
          setSuccessMessage('Antrenman programınız taslak olarak güncellendi.');
        }

        if (onGoToMyWorkouts) {
          setTimeout(() => {
            onGoToMyWorkouts();
          }, 900);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const routineId = `routine_${Date.now()}`;
    const docPath = `sharedRoutines/${routineId}`;

    try {
      await setDoc(doc(db, 'sharedRoutines', routineId), {
        userId: user.uid,
        authorName: authorName.slice(0, 100),
        title: trimmedTitle,
        durationMin: numDuration,
        targetDays: safeTargetDays,
        category,
        equipments: finalEquipments.slice(0, 30),
        steps: validSteps.slice(0, 30),
        status: finalStatus,
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (finalStatus === 'onay bekliyor') {
        setSuccessMessage('Antrenman programınız onaya gönderildi.');
      } else {
        setSuccessMessage('Antrenman programınız taslak olarak kaydedildi.');
      }

      setTitle('');
      setDurationMin(45);
      setTargetDays(3);
      setCategory('Kuvvet');
      setEquipments([]);
      setEquipmentInput('');
      setSteps(['', '']);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1">
      <div className="max-w-[900px] mx-auto px-6">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              Akın Fitness Salonu ·{' '}
              {isEditing
                ? `Antrenman Düzenleme (${authorName})`
                : `Üye Antrenman Paylaşımı (${authorName})`}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {isEditing ? 'Antrenmanı Düzenle' : 'Antrenman paylaş'}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {isEditing
                ? 'Mevcut antrenman bilgilerini güncelleyip kaydedebilirsin. Yayındaki veya reddedilmiş antrenmanlar kaydedildiğinde durumu tekrar "onay bekliyor" olur.'
                : 'Kendi antrenman rotanı, kullandığın spor aletlerini ve uygulama adımlarını oluşturup kaydet veya eğitmen onayına gönder.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setIsAiModalOpen(true)}
              className="px-4 py-2.5 text-xs font-semibold bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/40 rounded-lg hover:bg-[#00ff66] hover:text-[#121416] transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Yapay Zekâ ile Doldur</span>
            </button>
            {onGoToMyWorkouts && (
              <button
                type="button"
                onClick={onGoToMyWorkouts}
                className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#00ff66]" />
                <span>Antrenmanlarım</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoHome}
              className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ana Sayfaya Dön
            </button>
          </div>
        </div>

        <AiRoutineGeneratorModal
          isOpen={isAiModalOpen}
          onClose={() => setIsAiModalOpen(false)}
          currentUser={user}
          onUseInShare={(plan) => {
            setTitle(plan.title);
            setDurationMin(plan.durationMin);
            setTargetDays(plan.targetDays);
            setCategory(plan.category);
            setEquipments(plan.equipments);
            setSteps(plan.steps);
            setSuccessMessage('Yapay zekâ antrenman planı forma başarıyla aktarıldı.');
          }}
          onSaveSuccess={() => {
            if (onGoToMyWorkouts) onGoToMyWorkouts();
          }}
        />

        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 sm:p-8 space-y-6">
          {isEditing && initialRoutine && (
            <div className="p-3.5 rounded-lg bg-[#121416] border border-white/[0.1] flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8]">
              <span>
                Düzenlenen antrenman mevcut durumu:{' '}
                <strong className="text-[#00ff66]">{initialRoutine.status}</strong>
              </span>
              {(initialRoutine.status === 'yayında' ||
                initialRoutine.status === 'reddedildi') && (
                <span className="text-amber-300 font-medium">
                  Kaydedildiğinde durum otomatik olarak &ldquo;onay bekliyor&rdquo; olacaktır.
                </span>
              )}
            </div>
          )}

          {/* 1. Antrenman Adı, Süre (1-600 dk) ve Haftalık Gün Sayısı */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            <div className="sm:col-span-6">
              <label
                htmlFor="routine-title"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                Antrenman adı (zorunlu)
              </label>
              <input
                id="routine-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError) setTitleError('');
                }}
                placeholder="Örn: Tüm Vücut İstasyon Serisi"
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              {titleError && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {titleError}
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="routine-duration"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                Süre (1–600 dk)
              </label>
              <input
                id="routine-duration"
                type="number"
                min={1}
                max={600}
                value={durationMin}
                onChange={(e) => {
                  setDurationMin(Number(e.target.value));
                  if (durationError) setDurationError('');
                }}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
              {durationError && (
                <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                  {durationError}
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="routine-days"
                className="block text-xs font-medium text-[#e2e8f0] mb-2"
              >
                Haftalık Gün Sayısı
              </label>
              <input
                id="routine-days"
                type="number"
                min={1}
                max={7}
                value={targetDays}
                onChange={(e) => setTargetDays(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
              />
            </div>
          </div>

          {/* 2. Kategori Seçimi: Isınma, Kardiyo, Kuvvet, Esneklik (İkonlu Seçici Butonlar) */}
          <div>
            <span className="block text-xs font-medium text-[#e2e8f0] mb-2.5">
              Kategori
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-lg border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#00ff66] text-[#121416] border-[#00ff66]'
                        : 'bg-[#121416] text-[#94a3b8] border-white/[0.1] hover:border-white/25 hover:text-[#e2e8f0]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Spor Aletleri / Ekipmanlar: Etiket Girişi, En Az 2 */}
          <div>
            <label
              htmlFor="equipment-tag-input"
              className="block text-xs font-medium text-[#e2e8f0] mb-2"
            >
              Spor Aletleri / Ekipmanlar (en az 2 etiket ekleyin)
            </label>

            <div className="flex items-center gap-2.5">
              <input
                id="equipment-tag-input"
                type="text"
                value={equipmentInput}
                onChange={(e) => setEquipmentInput(e.target.value)}
                onKeyDown={handleEquipmentKeyDown}
                placeholder="Alet adı yazıp Enter'a veya Ekle'ye basın (Örn: Kablo İstasyonu)"
                className="flex-1 px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
              />
              <button
                type="button"
                onClick={handleAddEquipmentTag}
                className="px-4 py-2.5 bg-[#121416] text-[#00ff66] border border-[#00ff66]/40 hover:border-[#00ff66] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                + Ekle
              </button>
            </div>

            {equipments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mt-3">
                {equipments.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#121416] border border-white/[0.12] text-xs text-[#e2e8f0]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEquipmentTag(item)}
                      className="text-[#94a3b8] hover:text-amber-400 cursor-pointer"
                      aria-label={`${item} etiketini kaldır`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {equipmentsError && (
              <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                {equipmentsError}
              </p>
            )}
          </div>

          {/* 4. Uygulama Adımları: "+ Adım ekle" ile çoğalan liste, en az 2 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="block text-xs font-medium text-[#e2e8f0]">
                Uygulama adımları (en az 2 adım)
              </span>
              <button
                type="button"
                onClick={handleAddStepField}
                className="text-xs font-semibold text-[#00ff66] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Adım ekle</span>
              </button>
            </div>

            <div className="space-y-3">
              {steps.map((stepVal, idx) => (
                <div key={idx} className="flex items-center gap-2.5">
                  <span className="text-xs font-semibold text-[#00ff66] w-6 tabular-nums shrink-0">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={stepVal}
                    onChange={(e) => handleStepChange(idx, e.target.value)}
                    placeholder={`${idx + 1}. antrenman adımını yazın (Örn: 10 dk eğimli koşu bandında ısınma)`}
                    className="flex-1 px-4 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
                  />
                  {steps.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStepField(idx)}
                      className="p-2 text-[#94a3b8] hover:text-amber-400 cursor-pointer"
                      aria-label={`${idx + 1}. adımı sil`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-3">
              <button
                type="button"
                onClick={handleAddStepField}
                className="px-3.5 py-2 rounded-lg bg-[#121416] border border-white/[0.1] hover:border-[#00ff66]/50 text-xs font-semibold text-[#e2e8f0] transition-colors cursor-pointer"
              >
                + Adım ekle
              </button>
            </div>

            {stepsError && (
              <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
                {stepsError}
              </p>
            )}
          </div>

          {successMessage && (
            <div
              className="p-3.5 rounded-lg bg-[#00ff66]/10 border border-[#00ff66]/30 text-xs font-medium text-[#00ff66] flex items-center gap-2"
              role="status"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* 5. İki Düğme: "Taslak kaydet" ve "Onaya gönder" */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-end gap-3.5">
            {(!isEditing ||
              (initialRoutine?.status !== 'yayında' &&
                initialRoutine?.status !== 'reddedildi')) && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSaveRoutine('taslak')}
                className="px-5 py-3 rounded-lg bg-[#121416] text-[#e2e8f0] border border-white/[0.14] hover:border-[#00ff66] text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
              >
                <FileText className="w-4 h-4 text-[#00ff66]" />
                <span>Taslak kaydet</span>
              </button>
            )}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSaveRoutine('onay bekliyor')}
              className="px-6 py-3 rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>
                {isEditing
                  ? initialRoutine?.status === 'yayında' ||
                    initialRoutine?.status === 'reddedildi'
                    ? 'Kaydet ve Tekrar Onaya Gönder'
                    : 'Değişiklikleri Onaya Gönder'
                  : 'Onaya gönder'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
