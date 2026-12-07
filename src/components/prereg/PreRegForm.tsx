import React from 'react';
import { AlertCircle, CalendarClock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from 'react-hook-form';
import type { PreRegistrationFormValues } from '../../../shared/schemas/workoutSchemas';
import type { GoalId, LevelType, SupportedTimezone } from '../../types/fitness';
import AppointmentCalendarPicker from '../appointments/AppointmentCalendarPicker';
import { formatAppointmentDisplayLabel } from '../../services/appointmentCalendarService';

const GOALS: { id: GoalId; labelTr: string; labelEn: string }[] = [
  { id: 'baslangic', labelTr: 'Spora Yeni Başlıyorum', labelEn: 'Just Starting Out' },
  { id: 'kilo-verme', labelTr: 'Yağ Yakımı & Kondisyon', labelEn: 'Fat Loss & Conditioning' },
  { id: 'kas-gelistirme', labelTr: 'Kas Gelişimi & Kuvvet', labelEn: 'Muscle Growth & Strength' },
  { id: 'form-koruma', labelTr: 'Form Koruma & Zindelik', labelEn: 'Stay Fit & Active' },
];

interface PreRegFormProps {
  register: UseFormRegister<PreRegistrationFormValues>;
  errors: FieldErrors<PreRegistrationFormValues>;
  setValue: UseFormSetValue<PreRegistrationFormValues>;
  selectedGoal: GoalId;
  selectedLevel: LevelType;
  appointmentDate: string;
  appointmentSlot: string;
  timezone: SupportedTimezone;
  onSelectGoal: (goal: GoalId) => void;
  onSelectLevel: (level: LevelType) => void;
  onChangeAppointmentDate: (date: string) => void;
  onChangeAppointmentSlot: (slot: string) => void;
  onChangeTimezone: (tz: SupportedTimezone) => void;
  onOpenKvkkModal: () => void;
  onGoToKvkk?: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  formError: string;
  savingAppointment: boolean;
}

export default function PreRegForm({
  register,
  errors,
  setValue,
  selectedGoal,
  selectedLevel,
  appointmentDate,
  appointmentSlot,
  timezone,
  onSelectGoal,
  onSelectLevel,
  onChangeAppointmentDate,
  onChangeAppointmentSlot,
  onChangeTimezone,
  onOpenKvkkModal,
  onGoToKvkk,
  onSubmit,
  formError,
  savingAppointment,
}: PreRegFormProps) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');
  const scheduledSummary = formatAppointmentDisplayLabel(
    appointmentDate,
    appointmentSlot,
    timezone
  );

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <input type="hidden" {...register('preferredTime')} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label
            htmlFor="preReg-fullName"
            className="block text-xs font-medium text-[#e2e8f0] mb-2"
          >
            {t('preReg.fullNameLabel')}
          </label>
          <input
            id="preReg-fullName"
            type="text"
            autoComplete="name"
            placeholder={t('preReg.fullNamePlaceholder')}
            className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
            {...register('fullName')}
          />
          {errors.fullName?.message && (
            <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
              {errors.fullName.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="preReg-phone"
            className="block text-xs font-medium text-[#e2e8f0] mb-2"
          >
            {t('preReg.phoneLabel')}
          </label>
          <input
            id="preReg-phone"
            type="tel"
            autoComplete="tel"
            placeholder="05XX XXX XX XX"
            className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66] tabular-nums"
            {...register('phone')}
          />
          {errors.phone?.message && (
            <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
              {errors.phone.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label
            htmlFor="preReg-goalSelect"
            className="block text-xs font-medium text-[#e2e8f0] mb-2"
          >
            {t('preReg.goalLabel')}
          </label>
          <select
            id="preReg-goalSelect"
            value={selectedGoal}
            onChange={(e) => {
              const nextGoal = e.target.value as GoalId;
              setValue('goal', nextGoal, { shouldValidate: true });
              onSelectGoal(nextGoal);
            }}
            className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
          >
            {GOALS.map((g) => (
              <option key={g.id} value={g.id}>
                {isEn ? g.labelEn : g.labelTr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="preReg-levelSelect"
            className="block text-xs font-medium text-[#e2e8f0] mb-2"
          >
            {t('preReg.levelLabel')}
          </label>
          <select
            id="preReg-levelSelect"
            value={selectedLevel}
            onChange={(e) => {
              const nextLevel = e.target.value as LevelType;
              setValue('level', nextLevel, { shouldValidate: true });
              onSelectLevel(nextLevel);
            }}
            className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] text-sm focus:outline-none focus:border-[#00ff66]"
          >
            <option value="Başlangıç">{t('preReg.levelBeginner')}</option>
            <option value="Orta">{t('preReg.levelIntermediate')}</option>
            <option value="İleri">{t('preReg.levelAdvanced')}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-end">
        <div>
          <label
            htmlFor="preReg-email"
            className="block text-xs font-medium text-[#e2e8f0] mb-2"
          >
            {t('preReg.emailLabel')}
          </label>
          <input
            id="preReg-email"
            type="email"
            autoComplete="email"
            placeholder={t('auth.emailPlaceholder')}
            className="w-full px-4 py-3 rounded-lg bg-[#121416] border border-white/[0.1] text-[#e2e8f0] placeholder-[#94a3b8]/50 text-sm focus:outline-none focus:border-[#00ff66]"
            {...register('email')}
          />
          {errors.email?.message && (
            <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="px-4 py-2.5 rounded-lg bg-[#121416] border border-[#00ff66]/30 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] text-[#94a3b8] inline-flex items-center gap-1">
              <CalendarClock className="w-3.5 h-3.5 text-[#00ff66]" />
              <span>{t('preReg.selectedSlotLabel')}</span>
            </p>
            <p className="text-xs font-semibold text-[#e2e8f0] mt-0.5 tabular-nums">
              {scheduledSummary}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-[#121416]/60 border border-white/[0.08] rounded-xl p-4">
        <AppointmentCalendarPicker
          slotType="tour"
          selectedDate={appointmentDate}
          selectedTime={appointmentSlot}
          timezone={timezone}
          onChangeDate={onChangeAppointmentDate}
          onChangeTime={onChangeAppointmentSlot}
          onChangeTimezone={onChangeTimezone}
        />
      </div>

      <div className="pt-1 space-y-1.5">
        <label
          htmlFor="preReg-kvkk"
          className="flex items-start gap-3 cursor-pointer select-none"
        >
          <input
            id="preReg-kvkk"
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#121416] text-[#00ff66] focus:ring-[#00ff66] cursor-pointer shrink-0"
            {...register('kvkkConsent')}
          />
          <span className="text-xs text-[#94a3b8] leading-relaxed">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onOpenKvkkModal();
              }}
              className="text-[#00ff66] font-medium hover:underline cursor-pointer"
            >
              {t('preReg.kvkkConsentPrefix')}
            </button>
            {t('preReg.kvkkConsentBody')}
            {onGoToKvkk && (
              <>
                {' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onGoToKvkk();
                  }}
                  className="text-[#e2e8f0] underline hover:text-[#00ff66] cursor-pointer"
                >
                  {t('preReg.kvkkFullPage')}
                </button>
              </>
            )}
          </span>
        </label>

        {errors.kvkkConsent?.message && (
          <p className="mt-1.5 text-xs font-medium text-amber-400" role="alert">
            {errors.kvkkConsent.message}
          </p>
        )}
      </div>

      {formError && (
        <div
          className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-start gap-2"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{formError}</span>
        </div>
      )}

      <div className="pt-2">
        <button
          type="submit"
          disabled={savingAppointment}
          className="w-full py-3.5 px-6 bg-[#00ff66] text-[#121416] font-semibold text-base rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-60"
        >
          {savingAppointment ? t('common.saving') : t('preReg.submitBtn')}
        </button>
      </div>
    </form>
  );
}
