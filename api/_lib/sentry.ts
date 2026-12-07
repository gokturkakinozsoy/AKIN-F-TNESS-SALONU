import crypto from 'crypto';

interface ParsedSentryDsn {
  ingestUrl: string;
  publicKey: string;
}

function parseSentryDsn(dsn: string): ParsedSentryDsn | null {
  try {
    const url = new URL(dsn.trim());
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, '');
    if (!publicKey || !projectId) return null;
    const ingestUrl = `${url.protocol}//${url.host}/api/${projectId}/envelope/`;
    return { ingestUrl, publicKey };
  } catch {
    return null;
  }
}

export async function captureServerException(
  err: unknown,
  context?: { endpoint?: string; tags?: Record<string, string> }
): Promise<void> {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;

  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;

  const errorObj = err instanceof Error ? err : new Error(String(err));
  const eventId = crypto.randomBytes(16).toString('hex');
  const sentAt = new Date().toISOString();

  const header = JSON.stringify({
    event_id: eventId,
    sent_at: sentAt,
    dsn,
  });

  const itemHeader = JSON.stringify({ type: 'event' });
  const eventBody = JSON.stringify({
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    platform: 'node',
    level: 'error',
    environment: process.env.NODE_ENV || 'production',
    tags: {
      runtime: 'vercel-api',
      ...(context?.endpoint ? { endpoint: context.endpoint } : {}),
      ...(context?.tags || {}),
    },
    exception: {
      values: [
        {
          type: errorObj.name || 'Error',
          value: errorObj.message.slice(0, 500),
          stacktrace: errorObj.stack
            ? {
                frames: errorObj.stack
                  .split('\n')
                  .slice(1, 10)
                  .map((line) => ({ filename: line.trim().slice(0, 200) })),
              }
            : undefined,
        },
      ],
    },
  });

  const envelope = `${header}\n${itemHeader}\n${eventBody}`;

  try {
    await fetch(parsed.ingestUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=akin-fitness-server/1.0`,
      },
      body: envelope,
    });
  } catch {
    // Sentry ağ hatası ana API yanıtını bozmamalı
  }
}
