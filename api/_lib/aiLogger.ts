import crypto from 'crypto';

export type AiLogEventStatus =
  | 'success'
  | 'rate_limited'
  | 'unauthorized'
  | 'validation_error'
  | 'error';

export interface AiLogPayload {
  endpoint: string;
  model?: string;
  uid?: string;
  status: AiLogEventStatus;
  httpStatus: number;
  durationMs: number;
  quotaRemaining?: number;
  safetyFilterTriggered?: boolean;
  safetyReplacements?: number;
  errorCode?: string;
}

export function hashUidForLog(uid?: string): string | undefined {
  if (!uid) return undefined;
  return crypto.createHash('sha256').update(uid).digest('hex').slice(0, 12);
}

export function logAiEvent(payload: AiLogPayload): void {
  const entry = {
    ts: new Date().toISOString(),
    service: 'akin-fitness-ai',
    endpoint: payload.endpoint,
    model: payload.model,
    uidHash: hashUidForLog(payload.uid),
    status: payload.status,
    httpStatus: payload.httpStatus,
    durationMs: Math.max(0, Math.round(payload.durationMs)),
    quotaRemaining: payload.quotaRemaining,
    safetyFilterTriggered: payload.safetyFilterTriggered ?? false,
    safetyReplacements: payload.safetyReplacements ?? 0,
    errorCode: payload.errorCode,
  };

  if (payload.status === 'error') {
    console.error(JSON.stringify(entry));
  } else {
    console.info(JSON.stringify(entry));
  }
}
