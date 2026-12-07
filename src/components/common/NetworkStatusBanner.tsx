import React, { useEffect, useState } from 'react';
import { doc, getDocFromServer } from 'firebase/firestore';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '../../firebase';
import { useOptionalGymStatus } from '../../contexts/GymStatusContext';

export default function NetworkStatusBanner() {
  const { t } = useTranslation();
  const gymStatus = useOptionalGymStatus();
  const pendingOfflineCount = gymStatus?.pendingOfflineCount ?? 0;
  const syncingOfflineQueue = gymStatus?.syncingOfflineQueue ?? false;
  const syncOfflineQueueNow = gymStatus?.syncOfflineQueueNow;

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [justReconnected, setJustReconnected] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkFeedback, setCheckFeedback] = useState('');

  useEffect(() => {
    const handleOffline = () => {
      setIsOnline(false);
      setJustReconnected(false);
      setCheckFeedback('');
    };

    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      setCheckFeedback('');
      setTimeout(() => {
        setJustReconnected(false);
      }, 4000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const handleRetryConnection = async () => {
    setChecking(true);
    setCheckFeedback('');
    try {
      await getDocFromServer(doc(db, 'membershipPackages', 'monthly'));
      setIsOnline(true);
      setJustReconnected(true);
      if (syncOfflineQueueNow) {
        await syncOfflineQueueNow();
      }
      setTimeout(() => {
        setJustReconnected(false);
      }, 4000);
    } catch {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        setIsOnline(true);
        if (syncOfflineQueueNow) {
          await syncOfflineQueueNow();
        }
      } else {
        setIsOnline(false);
        setCheckFeedback(t('network.retryFailed'));
      }
    } finally {
      setChecking(false);
    }
  };

  if (isOnline && !justReconnected && pendingOfflineCount === 0 && !syncingOfflineQueue) {
    return null;
  }

  if (isOnline && (syncingOfflineQueue || pendingOfflineCount > 0)) {
    return (
      <div
        role="status"
        className="bg-amber-500/12 border-b border-amber-500/30 text-amber-100 px-4 py-2.5 text-xs sm:text-sm"
      >
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <RefreshCw
              className={`w-4 h-4 text-amber-400 shrink-0 ${
                syncingOfflineQueue ? 'animate-spin' : ''
              }`}
            />
            <span className="font-medium">
              {syncingOfflineQueue
                ? t('network.syncingNow', { count: pendingOfflineCount })
                : t('network.offlinePendingCount', {
                    count: pendingOfflineCount,
                  })}
            </span>
          </div>
          {syncOfflineQueueNow && !syncingOfflineQueue && (
            <button
              type="button"
              onClick={() => void syncOfflineQueueNow()}
              className="px-3 py-1 rounded-lg bg-amber-400 text-[#121416] font-semibold text-xs hover:bg-amber-300 transition-colors cursor-pointer"
            >
              {t('network.syncNowBtn')}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (isOnline && justReconnected) {
    return (
      <div
        role="status"
        className="bg-[#00ff66]/10 border-b border-[#00ff66]/30 text-[#e2e8f0] px-4 py-2.5 text-xs sm:text-sm"
      >
        <div className="max-w-[1200px] mx-auto flex items-center justify-center gap-2">
          <Wifi className="w-4 h-4 text-[#00ff66] shrink-0" />
          <span className="font-medium">{t('network.reconnected')}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="bg-amber-500/15 border-b border-amber-500/35 text-amber-100 px-4 py-3 text-xs sm:text-sm"
    >
      <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5">
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
          <div>
            <p className="font-semibold text-amber-200">
              {t('network.offlineTitle')}
            </p>
            <p className="text-xs text-amber-100/80 mt-0.5">
              {checkFeedback ||
                (pendingOfflineCount > 0
                  ? t('network.offlinePendingCount', {
                      count: pendingOfflineCount,
                    })
                  : t('network.offlineSubtitle'))}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={checking}
          onClick={() => void handleRetryConnection()}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-amber-400 text-[#121416] font-semibold text-xs hover:bg-amber-300 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          <span>
            {checking ? t('network.retryChecking') : t('network.retryButton')}
          </span>
        </button>
      </div>
    </div>
  );
}
