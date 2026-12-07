import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { ArrowLeft } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { db } from './firebase';
import { useAuth } from './contexts/AuthContext';
import KvkkPolicyModal from './components/legal/KvkkPolicyModal';
import PreRegStepsCard from './components/prereg/PreRegStepsCard';
import PreRegSuccessCard from './components/prereg/PreRegSuccessCard';
import PreRegForm from './components/prereg/PreRegForm';
import type { GoalId, LevelType, SupportedTimezone } from './types/fitness';
import {
  PreRegistrationFormSchema,
  type PreRegistrationFormValues,
} from '../shared/schemas/workoutSchemas';
import {
  formatAppointmentDisplayLabel,
  reserveAppointmentSlot,
} from './services/appointmentCalendarService';
import {
  addDaysToDateStr,
  getTurkeyDateStr,
  getTurkeyTimeStr,
} from './utils/membershipHelpers';

export default function PreRegistrationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    currentUser,
    selectedGoal,
    selectedLevel,
    profileHeightCm,
    profileWeightKg,
    profileWeeklyDays,
    handleSelectGoal,
    setSelectedLevel,
  } = useAuth();
  const [showKvkkDetails, setShowKvkkDetails] = useState(false);
  const [formError, setFormError] = useState('');

  const initialDate =
    getTurkeyTimeStr() >= '19:00'
      ? addDaysToDateStr(getTurkeyDateStr(), 1)
      : getTurkeyDateStr();
  const [appointmentDate, setAppointmentDate] = useState<string>(initialDate);
  const [appointmentSlot, setAppointmentSlot] = useState<string>('18:00');
  const [timezone, setTimezone] = useState<SupportedTimezone>('Europe/Istanbul');

  const [submittedSummary, setSubmittedSummary] = useState<{
    fullName: string;
    phone: string;
    goal: GoalId;
    level: LevelType;
    scheduledLabel: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<PreRegistrationFormValues>({
    resolver: zodResolver(PreRegistrationFormSchema),
    defaultValues: {
      fullName: currentUser?.displayName || '',
      phone: '',
      email: currentUser?.email || '',
      goal: selectedGoal,
      level: selectedLevel,
      preferredTime: formatAppointmentDisplayLabel(
        initialDate,
        '18:00',
        'Europe/Istanbul'
      ),
      appointmentDate: initialDate,
      appointmentSlot: '18:00',
      timezone: 'Europe/Istanbul',
      kvkkConsent: false,
    },
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const label = formatAppointmentDisplayLabel(
      appointmentDate,
      appointmentSlot,
      timezone
    ).slice(0, 100);
    setValue('appointmentDate', appointmentDate);
    setValue('appointmentSlot', appointmentSlot);
    setValue('timezone', timezone);
    setValue('preferredTime', label, { shouldValidate: true });
  }, [appointmentDate, appointmentSlot, timezone, setValue]);

  useEffect(() => {
    if (currentUser) {
      if (!getValues('fullName') && currentUser.displayName) {
        setValue('fullName', currentUser.displayName);
      }
      if (!getValues('email') && currentUser.email) {
        setValue('email', currentUser.email);
      }
    }
  }, [currentUser, getValues, setValue]);

  useEffect(() => {
    setValue('goal', selectedGoal);
  }, [selectedGoal, setValue]);

  useEffect(() => {
    setValue('level', selectedLevel);
  }, [selectedLevel, setValue]);

  const onSubmit = async (data: PreRegistrationFormValues) => {
    setFormError('');

    const scheduledLabel = formatAppointmentDisplayLabel(
      appointmentDate,
      appointmentSlot,
      timezone
    ).slice(0, 100);

    let reservedSlotId: string;
    try {
      reservedSlotId = await reserveAppointmentSlot({
        slotType: 'tour',
        date: appointmentDate,
        time: appointmentSlot,
      });
    } catch (slotErr) {
      setFormError(
        slotErr instanceof Error
          ? slotErr.message
          : t('preReg.slotFullErr')
      );
      return;
    }

    if (currentUser) {
      const appointmentId = `apt_${Date.now()}`;
      try {
        await setDoc(
          doc(db, 'users', currentUser.uid, 'appointments', appointmentId),
          {
            userId: currentUser.uid,
            fullName: data.fullName,
            phone: data.phone,
            email: data.email,
            goal: data.goal,
            level: data.level,
            preferredTime: scheduledLabel,
            appointmentDate,
            appointmentSlot,
            timezone,
            slotId: reservedSlotId,
            status: 'onay bekliyor',
            createdAt: serverTimestamp(),
          }
        );

        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          await updateDoc(userRef, {
            displayName: data.fullName,
            goal: data.goal,
            level: data.level,
            kvkkConsent: true,
            kvkkConsentAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            userId: currentUser.uid,
            displayName: data.fullName,
            goal: data.goal,
            level: data.level,
            heightCm: profileHeightCm,
            weightKg: profileWeightKg,
            weeklyDays: profileWeeklyDays,
            kvkkConsent: true,
            kvkkConsentAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        setSubmittedSummary({
          fullName: data.fullName,
          phone: data.phone,
          goal: data.goal,
          level: data.level,
          scheduledLabel,
        });
      } catch (error) {
        console.error('Member appointment save error:', error);
        setFormError(t('preReg.memberSaveErr'));
      }
      return;
    }

    const publicAppointmentId = `pub_apt_${Date.now()}`;
    try {
      await setDoc(doc(db, 'publicAppointments', publicAppointmentId), {
        fullName: data.fullName,
        phone: data.phone,
        email: data.email,
        goal: data.goal,
        level: data.level,
        preferredTime: scheduledLabel,
        appointmentDate,
        appointmentSlot,
        timezone,
        slotId: reservedSlotId,
        status: 'onay bekliyor',
        createdAt: serverTimestamp(),
      });
      setSubmittedSummary({
        fullName: data.fullName,
        phone: data.phone,
        goal: data.goal,
        level: data.level,
        scheduledLabel,
      });
    } catch (error) {
      console.error('Public appointment save error:', error);
      setFormError(t('preReg.publicSaveErr'));
    }
  };

  return (
    <section className="py-16 lg:py-20 flex-1 bg-[#121416]">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {t('preReg.eyebrow')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('preReg.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('preReg.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-4 py-2.5 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('common.backHome')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <PreRegStepsCard onGoToMembership={() => navigate('/uyelik')} />

          <div className="lg:col-span-7">
            <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 sm:p-9">
              {submittedSummary ? (
                <PreRegSuccessCard
                  fullName={submittedSummary.fullName}
                  phone={submittedSummary.phone}
                  goal={submittedSummary.goal}
                  level={submittedSummary.level}
                  scheduledLabel={submittedSummary.scheduledLabel}
                  onReset={() => {
                    setSubmittedSummary(null);
                    setValue('phone', '');
                    setValue('kvkkConsent', false);
                    setFormError('');
                  }}
                  onGoHome={() => navigate('/')}
                />
              ) : (
                <PreRegForm
                  register={register}
                  errors={errors}
                  setValue={setValue}
                  selectedGoal={selectedGoal}
                  selectedLevel={selectedLevel}
                  appointmentDate={appointmentDate}
                  appointmentSlot={appointmentSlot}
                  timezone={timezone}
                  onSelectGoal={(goal) => void handleSelectGoal(goal)}
                  onSelectLevel={setSelectedLevel}
                  onChangeAppointmentDate={setAppointmentDate}
                  onChangeAppointmentSlot={setAppointmentSlot}
                  onChangeTimezone={setTimezone}
                  onOpenKvkkModal={() => setShowKvkkDetails(true)}
                  onGoToKvkk={() => navigate('/kvkk')}
                  onSubmit={handleSubmit(onSubmit)}
                  formError={formError}
                  savingAppointment={isSubmitting}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <KvkkPolicyModal
        isOpen={showKvkkDetails}
        onClose={() => setShowKvkkDetails(false)}
        onAccept={() => {
          setValue('kvkkConsent', true, { shouldValidate: true });
        }}
      />
    </section>
  );
}
