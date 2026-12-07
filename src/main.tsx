import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { registerSW } from 'virtual:pwa-register';
import i18n from './i18n';
import App from './App.tsx';
import AppErrorBoundary from './components/common/AppErrorBoundary.tsx';
import { queryClient } from './lib/queryClient.ts';
import { initSentryClient } from './utils/sentryClient.ts';
import { notifyToast } from './utils/toast.ts';
import './index.css';

initSentryClient();

function isEmbeddedFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD && !isEmbeddedFrame()) {
    try {
      registerSW({
        immediate: true,
        onOfflineReady() {
          notifyToast.info(i18n.t('common.offlineReady'));
        },
      });
    } catch {
      // SW registration failure should not block rendering
    }
  } else {
    void navigator.serviceWorker
      .getRegistrations()
      .then(async (registrations) => {
        await Promise.all(
          registrations.map((reg) => reg.unregister().catch(() => false))
        );
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter(
                (key) =>
                  key.includes('workbox') ||
                  key.includes('precache') ||
                  key.includes('dev-sw')
              )
              .map((key) => caches.delete(key).catch(() => false))
          );
        }
      })
      .catch(() => {
        // Ignore restricted iframe SW/CacheStorage errors
      });
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter useTransitions={false}>
        <App />
        <Toaster
          position="bottom-center"
          theme="dark"
          richColors
          closeButton
          toastOptions={{
            classNames: {
              toast:
                'bg-[#1a1d20] border border-white/15 text-[#e2e8f0] shadow-2xl',
            },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  </AppErrorBoundary>
);
