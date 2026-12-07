import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, CreditCard, Plus, UserPlus } from 'lucide-react';
import type {
  MembershipPackageDoc,
  MembershipPackageId,
  MembershipPaymentDoc,
  PaymentMethod,
  UserMembershipDoc,
} from '../../../types/fitness';
import type { AdminUserOption } from '../../../hooks/useAdminPanelData';
import {
  addDaysToDateStr,
  formatCurrencyTry,
  formatTurkishDate,
  getEffectivePaymentStatus,
} from '../../../utils/membershipHelpers';

interface QuickAssignAndAidatSectionProps {
  draftPackages: MembershipPackageDoc[];
  memberships: UserMembershipDoc[];
  registeredUsers: AdminUserOption[];
  unpaidAidatPayments: MembershipPaymentDoc[];
  todayDateStr: string;
  busyKey: string | null;
  onAdminRenewMembership: (params: {
    targetUserId: string;
    memberName: string;
    selectedPackage: MembershipPackageDoc;
    paymentMethod: PaymentMethod;
    existingMembership: UserMembershipDoc | null;
  }) => Promise<unknown>;
  onCreateAidatDue?: (params: {
    userId: string;
    memberName: string;
    packageId: MembershipPackageId;
    packageName: string;
    durationMonths: 1 | 3 | 6 | 12;
    amountTry: number;
    dueDate: string;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => Promise<string>;
  onCollectAidatPayment?: (
    userId: string,
    paymentId: string,
    paymentMethod: PaymentMethod
  ) => Promise<unknown>;
  onSendDuesReminder?: (payment: MembershipPaymentDoc) => Promise<boolean>;
}

export default function QuickAssignAndAidatSection({
  draftPackages,
  memberships,
  registeredUsers,
  unpaidAidatPayments,
  todayDateStr,
  busyKey,
  onAdminRenewMembership,
  onCreateAidatDue,
  onCollectAidatPayment,
  onSendDuesReminder,
}: QuickAssignAndAidatSectionProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';

  const [assignUserId, setAssignUserId] = useState('');
  const [assignPackageId, setAssignPackageId] =
    useState<MembershipPackageId>('monthly');
  const [assignMethod, setAssignMethod] =
    useState<PaymentMethod>('Salon Veznesi');
  const [assignFeedback, setAssignFeedback] = useState('');

  const [aidatUserId, setAidatUserId] = useState('');
  const [aidatPackageId, setAidatPackageId] =
    useState<MembershipPackageId>('monthly');
  const [aidatAmount, setAidatAmount] = useState<number>(
    draftPackages[0]?.priceTry ?? 1500
  );
  const [aidatDueDate, setAidatDueDate] = useState<string>(() =>
    addDaysToDateStr(todayDateStr, 7)
  );
  const [aidatMethod, setAidatMethod] =
    useState<PaymentMethod>('Havale / EFT');
  const [aidatNotes, setAidatNotes] = useState('');
  const [aidatFeedback, setAidatFeedback] = useState('');
  const [remindedPaymentIds, setRemindedPaymentIds] = useState<
    Record<string, boolean>
  >({});

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignFeedback('');
    const targetUser = registeredUsers.find((u) => u.userId === assignUserId);
    const targetPkg = draftPackages.find(
      (p) => p.packageId === assignPackageId
    );
    if (!targetUser || !targetPkg) return;

    const existing =
      memberships.find((m) => m.userId === targetUser.userId) || null;
    await onAdminRenewMembership({
      targetUserId: targetUser.userId,
      memberName: targetUser.displayName,
      selectedPackage: targetPkg,
      paymentMethod: assignMethod,
      existingMembership: existing,
    });
    setAssignFeedback(
      t('admin.memberships.assignFeedback', {
        name: targetUser.displayName,
        pkg: targetPkg.name,
      })
    );
    setTimeout(() => setAssignFeedback(''), 3500);
  };

  const handleAidatPackageSelect = (nextId: MembershipPackageId) => {
    setAidatPackageId(nextId);
    const pkg = draftPackages.find((p) => p.packageId === nextId);
    if (pkg) setAidatAmount(pkg.priceTry);
  };

  const handleCreateAidatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateAidatDue) return;
    const targetUser = registeredUsers.find((u) => u.userId === aidatUserId);
    const targetPkg =
      draftPackages.find((p) => p.packageId === aidatPackageId) ||
      draftPackages[0];
    if (!targetUser || !targetPkg || aidatAmount <= 0) return;

    await onCreateAidatDue({
      userId: targetUser.userId,
      memberName: targetUser.displayName,
      packageId: targetPkg.packageId,
      packageName: targetPkg.name,
      durationMonths: targetPkg.durationMonths,
      amountTry: aidatAmount,
      dueDate: aidatDueDate,
      paymentMethod: aidatMethod,
      notes: aidatNotes,
    });
    setAidatFeedback(
      t('admin.memberships.aidatFeedback', {
        name: targetUser.displayName,
        amount: formatCurrencyTry(aidatAmount),
      })
    );
    setAidatNotes('');
    setTimeout(() => setAidatFeedback(''), 3500);
  };

  return (
    <>
      {/* Yönetici Hızlı Üyelik Tanımlama / Yenileme */}
      <form
        onSubmit={handleAssignSubmit}
        className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#00ff66]" />
          <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
            {t('admin.memberships.quickAssignTitle')}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] text-[#94a3b8] mb-1">
              {t('admin.memberships.registeredMemberLabel')}
            </label>
            <select
              required
              value={assignUserId}
              onChange={(e) => setAssignUserId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            >
              <option value="">
                {t('admin.memberships.selectMemberOpt')}
              </option>
              {registeredUsers.map((u) => (
                <option key={u.userId} value={u.userId}>
                  {u.displayName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[#94a3b8] mb-1">
              {t('admin.memberships.packageLabel')}
            </label>
            <select
              value={assignPackageId}
              onChange={(e) =>
                setAssignPackageId(e.target.value as MembershipPackageId)
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            >
              {draftPackages.map((p) => (
                <option key={p.packageId} value={p.packageId}>
                  {p.name} ({formatCurrencyTry(p.priceTry)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[#94a3b8] mb-1">
              {t('admin.memberships.paymentMethodLabel')}
            </label>
            <select
              value={assignMethod}
              onChange={(e) => setAssignMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
            >
              <option value="Salon Veznesi">
                {t('admin.memberships.paymentMethods.Salon Veznesi')}
              </option>
              <option value="Kredi / Banka Kartı">
                {t('admin.memberships.paymentMethods.Kredi / Banka Kartı')}
              </option>
              <option value="Havale / EFT">
                {t('admin.memberships.paymentMethods.Havale / EFT')}
              </option>
            </select>
          </div>

          <button
            type="submit"
            disabled={!assignUserId || Boolean(busyKey)}
            className="py-2.5 px-4 rounded-lg text-xs font-semibold bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('admin.memberships.assignRenewBtn')}</span>
          </button>
        </div>

        {assignFeedback && (
          <p className="text-xs font-medium text-[#00ff66]">{assignFeedback}</p>
        )}
      </form>

      {/* Aidat Borcu Oluştur & Bekleyen Aidatlar */}
      {onCreateAidatDue && (
        <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <form onSubmit={handleCreateAidatSubmit} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#00ff66]" />
                <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
                  {t('admin.memberships.aidatTitle')}
                </h3>
              </div>
              <span className="text-xs text-[#94a3b8] tabular-nums">
                {t('admin.memberships.pendingOverdueCount', {
                  count: unpaidAidatPayments.length,
                })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] text-[#94a3b8] mb-1">
                  {t('admin.memberships.memberLabel')}
                </label>
                <select
                  required
                  value={aidatUserId}
                  onChange={(e) => setAidatUserId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
                >
                  <option value="">
                    {t('admin.memberships.selectMemberOpt')}
                  </option>
                  {registeredUsers.map((u) => (
                    <option key={u.userId} value={u.userId}>
                      {u.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#94a3b8] mb-1">
                  {t('admin.memberships.planLabel')}
                </label>
                <select
                  value={aidatPackageId}
                  onChange={(e) =>
                    handleAidatPackageSelect(
                      e.target.value as MembershipPackageId
                    )
                  }
                  className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
                >
                  {draftPackages.map((p) => (
                    <option key={p.packageId} value={p.packageId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#94a3b8] mb-1">
                  {t('admin.memberships.aidatAmountLabel')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500000}
                  value={aidatAmount}
                  onChange={(e) => setAidatAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#00ff66] font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#94a3b8] mb-1">
                  {t('admin.memberships.dueDateLabel')}
                </label>
                <input
                  type="date"
                  required
                  value={aidatDueDate}
                  onChange={(e) => setAidatDueDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
                />
              </div>

              <button
                type="submit"
                disabled={!aidatUserId || aidatAmount <= 0 || Boolean(busyKey)}
                className="py-2.5 px-4 rounded-lg text-xs font-semibold bg-[#00ff66] text-[#121416] hover:bg-[#10b981] cursor-pointer disabled:opacity-50"
              >
                {t('admin.memberships.addAidatBtn')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={aidatMethod}
                onChange={(e) => setAidatMethod(e.target.value as PaymentMethod)}
                className="px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
              >
                <option value="Havale / EFT">
                  {t('admin.memberships.paymentMethods.Havale / EFT')}
                </option>
                <option value="Kredi / Banka Kartı">
                  {t('admin.memberships.paymentMethods.Kredi / Banka Kartı')}
                </option>
                <option value="Salon Veznesi">
                  {t('admin.memberships.paymentMethods.Salon Veznesi')}
                </option>
              </select>
              <input
                type="text"
                maxLength={160}
                value={aidatNotes}
                onChange={(e) => setAidatNotes(e.target.value)}
                placeholder={t('admin.memberships.aidatNotesPlaceholder')}
                className="px-3 py-2 rounded-lg bg-[#121416] border border-white/[0.1] text-xs text-[#e2e8f0]"
              />
            </div>

            {aidatFeedback && (
              <p className="text-xs font-medium text-[#00ff66]">
                {aidatFeedback}
              </p>
            )}
          </form>

          {unpaidAidatPayments.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
              <p className="text-xs font-semibold text-[#e2e8f0]">
                {t('admin.memberships.unpaidAidatListTitle')}
              </p>
              {unpaidAidatPayments.map((pay) => {
                const effPay = getEffectivePaymentStatus(pay, todayDateStr);
                const isPaying = busyKey === `aidat_pay_${pay.id}`;
                const isReminding = busyKey === `aidat_rem_${pay.id}`;
                const reminded = Boolean(remindedPaymentIds[pay.id]);
                return (
                  <div
                    key={pay.docPath || pay.id}
                    className="bg-[#121416] border border-white/[0.07] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#e2e8f0]">
                          {pay.memberName}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            effPay === 'gecikmiş'
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {t(`admin.memberships.paymentStatuses.${effPay}`, {
                            defaultValue: effPay,
                          })}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94a3b8] tabular-nums mt-0.5">
                        {pay.packageName} ·{' '}
                        <strong className="text-[#e2e8f0]">
                          {formatCurrencyTry(pay.amountTry)}
                        </strong>{' '}
                        ·{' '}
                        {t('admin.memberships.duePrefix', {
                          date: formatTurkishDate(
                            pay.dueDate || pay.periodEnd,
                            locale
                          ),
                        })}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {onCollectAidatPayment && (
                        <button
                          type="button"
                          disabled={isPaying}
                          onClick={() =>
                            void onCollectAidatPayment(
                              pay.userId,
                              pay.id,
                              'Salon Veznesi'
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] cursor-pointer disabled:opacity-50"
                        >
                          {isPaying
                            ? t('common.processing')
                            : t('admin.memberships.collectBtn')}
                        </button>
                      )}
                      {onSendDuesReminder && (
                        <button
                          type="button"
                          disabled={isReminding || reminded}
                          onClick={async () => {
                            const ok = await onSendDuesReminder(pay);
                            if (ok) {
                              setRemindedPaymentIds((prev) => ({
                                ...prev,
                                [pay.id]: true,
                              }));
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#1a1d20] text-amber-300 border border-amber-500/30 text-xs font-medium hover:bg-amber-500/10 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>
                            {reminded
                              ? t('admin.memberships.remindedBtn')
                              : t('admin.memberships.remindBtn')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
