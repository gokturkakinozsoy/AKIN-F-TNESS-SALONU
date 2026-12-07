import React, { useCallback } from 'react';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QrCode } from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { useGymStatus } from './contexts/GymStatusContext';
import { EQUIPMENT_LIST } from './data/equipment';
import { formatTurkishDate } from './utils/membershipHelpers';
import { useProfileData } from './hooks/useProfileData';
import ProfileDetailsForm from './components/profile/ProfileDetailsForm';
import AppointmentsSection from './components/profile/AppointmentsSection';
import WorkoutPlansSection from './components/profile/WorkoutPlansSection';
import MemberQrPassCard from './components/membership/MemberQrPassCard';
import KvkkPrivacySection from './components/profile/KvkkPrivacySection';
import type { GoalId, LevelType } from './types/fitness';

export type { ContentStatus } from './types/fitness';

export default function ProfilePage() {
  const { currentUser } = useAuth();
  if (!currentUser) return null;
  return <ProfileContent user={currentUser} />;
}

function ProfileContent({ user }: { user: User }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';
  const navigate = useNavigate();
  const {
    handleLogout,
    showToast,
    setSelectedGoal,
    setSelectedLevel,
    setActiveEquipment,
  } = useAuth();
  const { membershipData, lastOpenCheckIn } = useGymStatus();
  const {
    membership,
    effectiveStatus,
    attendanceStats,
    attendanceStreak,
    qrValue,
    busyAction: busyMembershipAction,
    handleSelfCheckIn,
    handleSelfCheckOut,
  } = membershipData;

  const handleProfileUpdated = useCallback(
    (updatedGoal: GoalId, updatedLevel: LevelType) => {
      setSelectedGoal(updatedGoal);
      setSelectedLevel(updatedLevel);
      const firstMatch = EQUIPMENT_LIST.find((eq) =>
        eq.goal.includes(updatedGoal)
      );
      if (firstMatch) setActiveEquipment(firstMatch);
    },
    [setActiveEquipment, setSelectedGoal, setSelectedLevel]
  );

  const {
    userRole,
    isCoachAdmin,
    displayName,
    setDisplayName,
    goal,
    setGoal,
    level,
    setLevel,
    heightCm,
    setHeightCm,
    weightKg,
    setWeightKg,
    weeklyDays,
    setWeeklyDays,
    kvkkConsent,
    kvkkConsentAtSeconds,
    loadingProfile,
    savingProfile,
    saveMessage,
    errorMessage,
    appointments,
    loadingAppointments,
    workoutPlans,
    loadingPlans,
    planTitle,
    setPlanTitle,
    planEquipment,
    setPlanEquipment,
    planNotes,
    setPlanNotes,
    savingPlan,
    planMessage,
    handleSaveProfile,
    handleCreateWorkoutPlan,
    handleUpdatePlanStatus,
    handleDeleteWorkoutPlan,
    handleCancelAppointment,
    handleRescheduleAppointment,
  } = useProfileData({ user, onProfileUpdated: handleProfileUpdated });

  const resolvedMemberName =
    displayName || user.displayName || user.email?.split('@')[0] || t('common.member');

  const onSelfCheckIn = async () => {
    const res = await handleSelfCheckIn();
    showToast(
      t('membership.checkInSuccessToast', {
        date: formatTurkishDate(res.checkInDate, locale),
        time: res.checkInTime,
      })
    );
  };

  const onSelfCheckOut = async (checkInId: string) => {
    const checkOutTime = await handleSelfCheckOut(checkInId);
    showToast(
      checkOutTime
        ? t('membership.checkOutSuccessWithTime', { time: checkOutTime })
        : t('membership.checkOutSuccess')
    );
  };

  return (
    <section className="py-10 sm:py-16 lg:py-20 flex-1">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="text-xs font-medium text-[#00ff66] mb-1.5">
              {t('profile.eyebrow')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
              {t('profile.title')}
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              {t('profile.subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => navigate('/uyelik')}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1a1d20] text-[#00ff66] border border-[#00ff66]/35 rounded-lg hover:bg-[#00ff66] hover:text-[#121416] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{t('profile.membershipPaymentsBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('common.backHome')}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-[#121416] bg-[#00ff66] rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('common.logout')}
            </button>
          </div>
        </div>

        {qrValue && (
          <MemberQrPassCard
            memberName={resolvedMemberName}
            qrValue={qrValue}
            membership={membership}
            effectiveStatus={effectiveStatus}
            attendanceStats={attendanceStats}
            attendanceStreak={attendanceStreak}
            lastOpenCheckIn={lastOpenCheckIn}
            busyAction={busyMembershipAction}
            onSelfCheckIn={onSelfCheckIn}
            onSelfCheckOut={onSelfCheckOut}
            compact
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <ProfileDetailsForm
            userEmail={user.email || ''}
            userRole={userRole}
            displayName={displayName}
            onChangeDisplayName={setDisplayName}
            goal={goal}
            onChangeGoal={setGoal}
            level={level}
            onChangeLevel={setLevel}
            heightCm={heightCm}
            onChangeHeightCm={setHeightCm}
            weightKg={weightKg}
            onChangeWeightKg={setWeightKg}
            weeklyDays={weeklyDays}
            onChangeWeeklyDays={setWeeklyDays}
            loading={loadingProfile}
            saving={savingProfile}
            saveMessage={saveMessage}
            errorMessage={errorMessage}
            onSubmit={handleSaveProfile}
          />

          <AppointmentsSection
            appointments={appointments}
            loading={loadingAppointments}
            onGoHome={() => navigate('/')}
            onCancelAppointment={handleCancelAppointment}
            onRescheduleAppointment={handleRescheduleAppointment}
          />
        </div>

        <WorkoutPlansSection
          workoutPlans={workoutPlans}
          loadingPlans={loadingPlans}
          isCoachAdmin={isCoachAdmin}
          planTitle={planTitle}
          onChangePlanTitle={setPlanTitle}
          planEquipment={planEquipment}
          onChangePlanEquipment={setPlanEquipment}
          planNotes={planNotes}
          onChangePlanNotes={setPlanNotes}
          savingPlan={savingPlan}
          planMessage={planMessage}
          onCreatePlan={handleCreateWorkoutPlan}
          onUpdatePlanStatus={handleUpdatePlanStatus}
          onDeletePlan={handleDeleteWorkoutPlan}
        />

        <KvkkPrivacySection
          user={user}
          userRole={userRole}
          kvkkConsent={kvkkConsent}
          kvkkConsentAtSeconds={kvkkConsentAtSeconds}
          onAccountDeleted={() => navigate('/')}
        />
      </div>
    </section>
  );
}
