import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { useGymStatus } from './contexts/GymStatusContext';
import type {
  MembershipPackageDoc,
  MembershipPaymentDoc,
  OnlinePaymentProvider,
  PaymentMethod,
} from './types/fitness';
import {
  DEFAULT_MEMBERSHIP_PACKAGES,
  diffDaysBetween,
  formatTurkishDate,
  getTurkeyDateStr,
} from './utils/membershipHelpers';
import { exportRowsToCsv } from './utils/csvExport';
import {
  fetchPaymentGatewayCapabilities,
  initiateOnlinePosCheckout,
  type PaymentGatewayCapabilities,
  verifyOnlinePosPayment,
} from './services/paymentPosService';
import MemberQrPassCard from './components/membership/MemberQrPassCard';
import MembershipReminderBanner from './components/membership/MembershipReminderBanner';
import CurrentMembershipStatusCard from './components/membership/CurrentMembershipStatusCard';
import MembershipPackagesGridCard from './components/membership/MembershipPackagesGridCard';
import MemberPaymentsAndCheckInsRow from './components/membership/MemberPaymentsAndCheckInsRow';
import PaymentReceiptModal from './components/membership/PaymentReceiptModal';
import OccupancyGaugeCard from './components/gym/OccupancyGaugeCard';

export default function MembershipPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'tr-TR';
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, showToast } = useAuth();
  const { occupancy, membershipData } = useGymStatus();
  const {
    packages,
    packagesLoading,
    membership,
    membershipLoading,
    effectiveStatus,
    expiryReminder,
    payments,
    paymentsLoading,
    checkIns,
    checkInsLoading,
    attendanceStats,
    attendanceStreak,
    duesSummary,
    qrValue,
    busyAction,
    handlePurchaseOrRenew,
    handleToggleFreeze,
    handleSelfCheckIn,
    handleSelfCheckOut,
    handlePayPendingAidat,
  } = membershipData;

  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod>('Kredi / Banka Kartı');
  const [selectedPosProvider, setSelectedPosProvider] =
    useState<OnlinePaymentProvider>('iyzico');
  const [posCapabilities, setPosCapabilities] =
    useState<PaymentGatewayCapabilities | null>(null);
  const [posBusy, setPosBusy] = useState(false);
  const [receiptModalPayment, setReceiptModalPayment] =
    useState<MembershipPaymentDoc | null>(null);
  const [actionError, setActionError] = useState('');
  const verifiedCallbackRef = useRef<string | null>(null);

  const todayStr = useMemo(() => getTurkeyDateStr(), []);
  const memberName =
    currentUser?.displayName || currentUser?.email?.split('@')[0] || t('common.member');

  const monthlyPackage = packages.find((p) => p.packageId === 'monthly');
  const monthlyBasePrice = monthlyPackage ? monthlyPackage.priceTry : 1500;

  const daysRemaining = useMemo(() => {
    if (!membership) return 0;
    return Math.max(0, diffDaysBetween(todayStr, membership.endDate));
  }, [membership, todayStr]);

  useEffect(() => {
    let active = true;
    void fetchPaymentGatewayCapabilities().then((caps) => {
      if (!active) return;
      setPosCapabilities(caps);
      if (caps.activeProviders.length > 0 && !caps.activeProviders.includes('iyzico')) {
        setSelectedPosProvider(caps.activeProviders[0]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const callbackContextRef = useRef({
    membership,
    payments,
    packages,
    handlePurchaseOrRenew,
    handlePayPendingAidat,
    showToast,
    navigate,
  });
  callbackContextRef.current = {
    membership,
    payments,
    packages,
    handlePurchaseOrRenew,
    handlePayPendingAidat,
    showToast,
    navigate,
  };

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Sanal POS (Stripe / iyzico) geri dönüş doğrulaması ve makbuz oluşturma
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const posStatus = searchParams.get('posStatus');
    const posProviderParam = searchParams.get('posProvider');
    const sessionId = searchParams.get('sessionId') || '';
    const token = searchParams.get('token') || '';

    if (!posStatus) return;

    if (posStatus === 'cancelled') {
      callbackContextRef.current.showToast(t('membership.posCancelledToast'));
      callbackContextRef.current.navigate('/uyelik', { replace: true });
      return;
    }

    if (
      posStatus !== 'success' ||
      (posProviderParam !== 'stripe' && posProviderParam !== 'iyzico')
    ) {
      return;
    }

    const verifyKey = `${posProviderParam}:${sessionId || token}`;
    if (!currentUser || packagesLoading || membershipLoading) return;
    if (!sessionId && !token) return;
    if (verifiedCallbackRef.current === verifyKey) return;
    verifiedCallbackRef.current = verifyKey;

    setPosBusy(true);
    setActionError('');

    void (async () => {
      try {
        const verified = await verifyOnlinePosPayment({
          provider: posProviderParam,
          sessionId: posProviderParam === 'stripe' ? sessionId : undefined,
          token: posProviderParam === 'iyzico' ? token : undefined,
        });
        if (!isMountedRef.current) return;

        const posMeta = {
          paymentProvider: verified.provider,
          providerTransactionId: verified.providerTransactionId,
          receiptNumber: verified.receiptNumber,
          cardLast4: verified.cardLast4,
          cardBrand: verified.cardBrand,
        };

        const {
          payments: currentPayments,
          membership: currentMembership,
          packages: currentPackages,
          handlePayPendingAidat: payAidatFn,
          handlePurchaseOrRenew: purchaseFn,
          showToast: toastFn,
          navigate: navFn,
        } = callbackContextRef.current;

        const syncWithTimeout = <T,>(promise: Promise<T>): Promise<T | 'sync_timeout'> =>
          Promise.race([
            promise,
            new Promise<'sync_timeout'>((resolve) =>
              setTimeout(() => resolve('sync_timeout'), 2500)
            ),
          ]);

        if (verified.purpose === 'aidat' && verified.pendingPaymentId) {
          const fallbackPkg =
            currentPackages.find((p) => p.packageId === verified.packageId) ||
            DEFAULT_MEMBERSHIP_PACKAGES.find((p) => p.packageId === verified.packageId) ||
            DEFAULT_MEMBERSHIP_PACKAGES[0];
          const matched = currentPayments.find((p) => p.id === verified.pendingPaymentId);
          const optimisticReceiptDoc: MembershipPaymentDoc = {
            ...(matched || {
              id: verified.pendingPaymentId,
              userId: currentUser.uid,
              memberName,
              packageId: fallbackPkg.packageId,
              packageName: fallbackPkg.name,
              durationMonths: fallbackPkg.durationMonths,
              amountTry: verified.paidAmountTry || fallbackPkg.priceTry,
              paymentMethod: 'Kredi / Banka Kartı',
              transactionType: 'Aidat Tahsilatı',
              periodStart: todayStr,
              periodEnd: todayStr,
              status: 'ödendi',
              paidDate: todayStr,
            }),
            status: 'ödendi',
            paymentMethod: 'Kredi / Banka Kartı',
            paidDate: todayStr,
            ...posMeta,
          };

          try {
            const aidatRes = await syncWithTimeout(
              payAidatFn(
                verified.pendingPaymentId,
                'Kredi / Banka Kartı',
                posMeta
              )
            );
            if (isMountedRef.current) {
              if (aidatRes === 'sync_timeout') {
                setReceiptModalPayment(optimisticReceiptDoc);
              } else {
                setReceiptModalPayment({
                  ...optimisticReceiptDoc,
                  periodStart: matched ? matched.periodStart : aidatRes.paidDate,
                  periodEnd: matched ? matched.periodEnd : aidatRes.paidDate,
                  paidDate: aidatRes.paidDate,
                });
              }
              toastFn(t('membership.aidatSuccessToast'));
            }
          } catch {
            if (isMountedRef.current) {
              setReceiptModalPayment(optimisticReceiptDoc);
              setActionError(t('membership.aidatError'));
            }
          }
        } else {
          const targetPkg =
            currentPackages.find((p) => p.packageId === verified.packageId) ||
            DEFAULT_MEMBERSHIP_PACKAGES.find((p) => p.packageId === verified.packageId) ||
            DEFAULT_MEMBERSHIP_PACKAGES[0];
          const optimisticReceiptDoc: MembershipPaymentDoc = {
            id: verified.providerTransactionId,
            userId: currentUser.uid,
            memberName,
            packageId: targetPkg.packageId,
            packageName: targetPkg.name,
            durationMonths: targetPkg.durationMonths,
            amountTry: verified.paidAmountTry || targetPkg.priceTry,
            paymentMethod: 'Kredi / Banka Kartı',
            transactionType: currentMembership ? 'Üyelik Yenileme' : 'Yeni Üyelik',
            periodStart: todayStr,
            periodEnd: todayStr,
            status: 'ödendi',
            paidDate: todayStr,
            ...posMeta,
          };

          try {
            const result = await syncWithTimeout(
              purchaseFn(targetPkg, 'Kredi / Banka Kartı', posMeta)
            );
            if (isMountedRef.current) {
              if (result === 'sync_timeout') {
                setReceiptModalPayment(optimisticReceiptDoc);
                toastFn(
                  t('membership.purchaseSuccessToast', {
                    type: t(`admin.memberships.txTypes.${optimisticReceiptDoc.transactionType}`, {
                      defaultValue: optimisticReceiptDoc.transactionType,
                    }),
                    date: formatTurkishDate(todayStr, locale),
                  })
                );
              } else {
                setReceiptModalPayment(result.payment);
                toastFn(
                  t('membership.purchaseSuccessToast', {
                    type: t(`admin.memberships.txTypes.${result.transactionType}`, {
                      defaultValue: result.transactionType,
                    }),
                    date: formatTurkishDate(result.endDate, locale),
                  })
                );
              }
            }
          } catch {
            if (isMountedRef.current) {
              setReceiptModalPayment(optimisticReceiptDoc);
              setActionError(t('membership.purchaseError'));
            }
          }
        }

        if (isMountedRef.current) {
          navFn('/uyelik', { replace: true });
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        setActionError(
          err instanceof Error ? err.message : t('membership.posVerifyError')
        );
        callbackContextRef.current.navigate('/uyelik', { replace: true });
      } finally {
        if (isMountedRef.current) setPosBusy(false);
      }
    })();
  }, [
    currentUser,
    locale,
    location.search,
    memberName,
    membershipLoading,
    packagesLoading,
    t,
    todayStr,
  ]);

  const handleSelectPackage = async (pkg: MembershipPackageDoc) => {
    setActionError('');
    if (!currentUser) {
      showToast(t('membership.loginRequiredToast'));
      navigate('/giris');
      return;
    }

    if (selectedPaymentMethod === 'Kredi / Banka Kartı') {
      setPosBusy(true);
      try {
        const checkout = await initiateOnlinePosCheckout({
          provider: selectedPosProvider,
          purpose: 'membership',
          packageId: pkg.packageId,
        });
        window.location.assign(checkout.checkoutUrl);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : t('membership.purchaseError')
        );
      } finally {
        setPosBusy(false);
      }
      return;
    }

    try {
      const result = await handlePurchaseOrRenew(pkg, selectedPaymentMethod, {
        paymentProvider: 'manual',
      });
      setReceiptModalPayment(result.payment);
      showToast(
        t('membership.purchaseSuccessToast', {
          type: t(`admin.memberships.txTypes.${result.transactionType}`, {
            defaultValue: result.transactionType,
          }),
          date: formatTurkishDate(result.endDate, locale),
        })
      );
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : t('membership.purchaseError')
      );
    }
  };

  const handleFreezeSubmit = async (reason: string) => {
    setActionError('');
    try {
      await handleToggleFreeze('dondurulmuş', reason);
      showToast(t('membership.frozenToast'));
    } catch {
      setActionError(t('membership.freezeError'));
    }
  };

  const handleUnfreeze = async () => {
    setActionError('');
    try {
      await handleToggleFreeze('aktif', '');
      showToast(t('membership.unfrozenToast'));
    } catch {
      setActionError(t('membership.unfreezeError'));
    }
  };

  const handleCheckInClick = async () => {
    setActionError('');
    try {
      const res = await handleSelfCheckIn();
      showToast(
        t('membership.checkInSuccessToast', {
          date: formatTurkishDate(res.checkInDate, locale),
          time: res.checkInTime,
        })
      );
    } catch {
      setActionError(t('membership.checkInError'));
    }
  };

  const lastOpenCheckIn = useMemo(
    () =>
      checkIns.find(
        (c) => c.checkInDate === todayStr && !c.checkOutTime
      ) ?? null,
    [checkIns, todayStr]
  );

  const handleCheckOutClick = async (checkInId: string) => {
    setActionError('');
    try {
      const checkOutTime = await handleSelfCheckOut(checkInId);
      showToast(
        checkOutTime
          ? t('membership.checkOutSuccessWithTime', { time: checkOutTime })
          : t('membership.checkOutSuccess')
      );
    } catch {
      setActionError(t('membership.checkOutError'));
    }
  };

  const handlePayAidatRow = async (paymentId: string) => {
    setActionError('');
    const targetPay = payments.find((p) => p.id === paymentId);

    if (selectedPaymentMethod === 'Kredi / Banka Kartı' && targetPay) {
      setPosBusy(true);
      try {
        const checkout = await initiateOnlinePosCheckout({
          provider: selectedPosProvider,
          purpose: 'aidat',
          packageId: targetPay.packageId,
          pendingPaymentId: targetPay.id,
        });
        window.location.assign(checkout.checkoutUrl);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : t('membership.aidatError')
        );
      } finally {
        setPosBusy(false);
      }
      return;
    }

    try {
      const aidatRes = await handlePayPendingAidat(paymentId, selectedPaymentMethod, {
        paymentProvider: 'manual',
      });
      if (targetPay) {
        setReceiptModalPayment({
          ...targetPay,
          status: 'ödendi',
          paymentMethod: selectedPaymentMethod,
          paidDate: aidatRes.paidDate,
          paymentProvider: 'manual',
          receiptNumber: aidatRes.receiptNumber,
        });
      }
      showToast(t('membership.aidatSuccessToast'));
    } catch {
      setActionError(t('membership.aidatError'));
    }
  };

  const handleExportPaymentsCsv = () => {
    exportRowsToCsv(
      `akin-fitness-odemelerim-${todayStr}.csv`,
      t('membership.csvPaymentsHeaders', { returnObjects: true }) as string[],
      payments.map((p) => [
        t(`admin.memberships.txTypes.${p.transactionType}`, {
          defaultValue: p.transactionType,
        }),
        p.packageName,
        p.durationMonths,
        p.amountTry,
        t(`admin.memberships.paymentMethods.${p.paymentMethod}`, {
          defaultValue: p.paymentMethod,
        }),
        p.periodStart,
        p.periodEnd,
        t(`admin.memberships.paymentStatuses.${p.status}`, {
          defaultValue: p.status,
        }),
      ])
    );
  };

  const scrollToPackages = () => {
    document
      .getElementById('uyelik-paketleri')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  const isAnyBusy = busyAction || posBusy;

  return (
    <div className="flex-1 flex flex-col">
      {currentUser && expiryReminder && (
        <MembershipReminderBanner
          reminder={expiryReminder}
          onRenewClick={scrollToPackages}
        />
      )}

      <section className="py-8 sm:py-12 lg:py-16 flex-1">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div>
              <p className="text-xs font-medium text-[#00ff66] mb-1.5 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{t('membership.eyebrow')}</span>
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
                {t('membership.title')}
              </h1>
              <p className="text-sm text-[#94a3b8] mt-1">
                {t('membership.subtitle')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] rounded-lg hover:border-[#00ff66] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('common.backHome')}</span>
            </button>
          </div>

          {actionError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300"
            >
              {actionError}
            </div>
          )}

          {posBusy && (
            <div className="p-4 rounded-xl bg-[#00ff66]/10 border border-[#00ff66]/30 text-sm text-[#00ff66]">
              {t('membership.posProcessing')}
            </div>
          )}

          <OccupancyGaugeCard
            occupancy={occupancy}
            variant="compact"
            onOpenClasses={() => navigate('/ders-programi')}
          />

          {currentUser && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <CurrentMembershipStatusCard
                membership={membership}
                membershipLoading={membershipLoading}
                effectiveStatus={effectiveStatus}
                daysRemaining={daysRemaining}
                busyAction={isAnyBusy}
                onScrollToPackages={scrollToPackages}
                onFreezeSubmit={handleFreezeSubmit}
                onUnfreeze={handleUnfreeze}
              />

              <div className="lg:col-span-7">
                <MemberQrPassCard
                  memberName={memberName}
                  qrValue={qrValue}
                  membership={membership}
                  effectiveStatus={effectiveStatus}
                  attendanceStats={attendanceStats}
                  attendanceStreak={attendanceStreak}
                  lastOpenCheckIn={lastOpenCheckIn}
                  busyAction={isAnyBusy}
                  onSelfCheckIn={handleCheckInClick}
                  onSelfCheckOut={handleCheckOutClick}
                />
              </div>
            </div>
          )}

          <MembershipPackagesGridCard
            currentUser={currentUser}
            packages={packages}
            packagesLoading={packagesLoading}
            membership={membership}
            effectiveStatus={effectiveStatus}
            todayStr={todayStr}
            monthlyBasePrice={monthlyBasePrice}
            selectedPaymentMethod={selectedPaymentMethod}
            setSelectedPaymentMethod={setSelectedPaymentMethod}
            selectedPosProvider={selectedPosProvider}
            setSelectedPosProvider={setSelectedPosProvider}
            posCapabilities={posCapabilities}
            busyAction={isAnyBusy}
            onSelectPackage={handleSelectPackage}
          />

          {currentUser ? (
            <MemberPaymentsAndCheckInsRow
              todayStr={todayStr}
              payments={payments}
              paymentsLoading={paymentsLoading}
              duesSummary={duesSummary}
              checkIns={checkIns}
              checkInsLoading={checkInsLoading}
              attendanceStats={attendanceStats}
              busyAction={isAnyBusy}
              onExportPaymentsCsv={handleExportPaymentsCsv}
              onPayPendingAidat={handlePayAidatRow}
              onOpenReceipt={(pay) => setReceiptModalPayment(pay)}
            />
          ) : (
            <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#e2e8f0]">
                  {t('membership.guestTitle')}
                </h3>
                <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
                  {t('membership.guestDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/giris')}
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('membership.guestCta')}
              </button>
            </div>
          )}
        </div>
      </section>

      <PaymentReceiptModal
        payment={receiptModalPayment}
        onClose={() => setReceiptModalPayment(null)}
      />
    </div>
  );
}
