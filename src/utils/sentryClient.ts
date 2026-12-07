import * as Sentry from '@sentry/react';

let initialized = false;

export function initSentryClient(): void {
  if (initialized) return;
  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
    beforeSend(event) {
      if (event.user) {
        delete event.user.email;
        delete event.user.ip_address;
      }
      return event;
    },
  });
  initialized = true;
}

export function captureClientException(
  error: unknown,
  extra?: Record<string, unknown>
): void {
  if (!initialized) return;
  Sentry.captureException(error, extra ? { extra } : undefined);
}
