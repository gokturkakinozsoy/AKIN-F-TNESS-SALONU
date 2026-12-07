import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { isVerifiedBootstrapAdminEmail } from '../../shared/auth/bootstrapAdmin';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
    }
  } catch {
    // Vercel ortamında sadece environment variable kullanılıyorsa sessizce devam et
  }
  return {};
}

const fileConfig = loadFirebaseAppletConfig();
const FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.VITE_FIREBASE_PROJECT_ID ||
  fileConfig.projectId ||
  '';
const FIRESTORE_DATABASE_ID =
  process.env.FIREBASE_DATABASE_ID ||
  process.env.VITE_FIREBASE_DATABASE_ID ||
  fileConfig.firestoreDatabaseId ||
  '(default)';

function getFirebaseAdminAuth() {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase projectId yapılandırması bulunamadı.');
  }
  const app = getApps().length
    ? getApp()
    : initializeApp({ projectId: FIREBASE_PROJECT_ID });
  return getAuth(app);
}

export function getConfiguredGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
}

// Gemini API istemcisi: process.env.GEMINI_API_KEY üzerinden çalışır
export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const DAILY_LIMIT = 20;
export const BURST_LIMIT = 5;
export const BURST_WINDOW_SECONDS = 60;
export const IP_BURST_LIMIT = 15;
export const IP_BURST_WINDOW_MS = 60_000;

// Redis/KV env değişkeni tanımlı olmayan yerel geliştirme ortamları için yedek bellek içi pencere
const ipSlidingWindowMap = new Map<string, number[]>();
let warnedMissingRedisInProd = false;

export function getTodayString(): string {
  // Türkiye saati UTC+3
  const now = new Date();
  const trDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return trDate.toISOString().slice(0, 10);
}

export function applyCorsHeaders(req: any, res: any, methods: string): boolean {
  const origin = req.headers?.origin;
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  const allowedOrigin = process.env.APP_URL;

  if (typeof origin === 'string' && origin) {
    let isAllowed = false;
    try {
      const originHost = new URL(origin).host;
      if (host && originHost === host) {
        isAllowed = true;
      } else if (allowedOrigin && origin === new URL(allowedOrigin).origin) {
        isAllowed = true;
      }
    } catch {
      isAllowed = false;
    }

    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else if (req.method === 'OPTIONS') {
      res.status(403).json({ error: 'İzin verilmeyen kaynak.' });
      return false;
    }
  }

  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', methods);
  return true;
}

function getClientIpHash(req: any): string {
  const rawForwarded = req.headers?.['x-forwarded-for'];
  const realIp = req.headers?.['x-real-ip'];
  const firstForwarded =
    typeof rawForwarded === 'string'
      ? rawForwarded.split(',')[0]?.trim()
      : Array.isArray(rawForwarded)
      ? rawForwarded[0]?.trim()
      : '';
  const clientIp =
    (typeof realIp === 'string' && realIp.trim()) ||
    firstForwarded ||
    req.socket?.remoteAddress ||
    'unknown';

  return crypto.createHash('sha256').update(clientIp).digest('hex').slice(0, 16);
}

function getDistributedRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim() ||
    '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim() ||
    '';
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

function checkInMemoryIpBurst(ipHash: string): {
  allowed: boolean;
  retryAfterSec?: number;
} {
  const now = Date.now();
  const cutoff = now - IP_BURST_WINDOW_MS;

  if (ipSlidingWindowMap.size > 2000) {
    for (const [key, stamps] of ipSlidingWindowMap.entries()) {
      const active = stamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        ipSlidingWindowMap.delete(key);
      } else {
        ipSlidingWindowMap.set(key, active);
      }
    }
  }

  const recent = (ipSlidingWindowMap.get(ipHash) || []).filter((t) => t > cutoff);
  if (recent.length >= IP_BURST_LIMIT) {
    const oldest = recent[0] || now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + IP_BURST_WINDOW_MS - now) / 1000)
    );
    ipSlidingWindowMap.set(ipHash, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  ipSlidingWindowMap.set(ipHash, recent);
  return { allowed: true };
}

/**
 * Dağıtık IP hız sınırı: Upstash Redis / Vercel KV REST API yapılandırılmışsa
 * tüm serverless örnekler arasında paylaşılan atomik sayaç kullanır;
 * yapılandırılmamışsa yerel bellek içi pencereye güvenli şekilde düşer.
 */
export async function checkIpBurstLimit(req: any): Promise<{
  allowed: boolean;
  retryAfterSec?: number;
  store?: 'redis' | 'memory';
}> {
  const ipHash = getClientIpHash(req);
  const redis = getDistributedRedisConfig();

  if (!redis) {
    if (process.env.NODE_ENV === 'production' && !warnedMissingRedisInProd) {
      warnedMissingRedisInProd = true;
      console.warn(
        'UPSTASH_REDIS_REST_URL / KV_REST_API_URL tanımlı değil; IP hız sınırı örnek-yerel bellekte çalışıyor.'
      );
    }
    return { ...checkInMemoryIpBurst(ipHash), store: 'memory' };
  }

  const windowBucket = Math.floor(Date.now() / IP_BURST_WINDOW_MS);
  const redisKey = `rl:ip:${ipHash}:${windowBucket}`;
  const ttlSec = Math.ceil(IP_BURST_WINDOW_MS / 1000) + 5;

  try {
    const response = await fetch(`${redis.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['EXPIRE', redisKey, ttlSec, 'NX'],
        ['TTL', redisKey],
      ]),
    });

    if (!response.ok) {
      throw new Error(`Redis pipeline HTTP ${response.status}`);
    }

    const results = (await response.json()) as Array<{ result?: number }>;
    const count = Number(results?.[0]?.result ?? 0);
    const remainingTtl = Math.max(1, Number(results?.[2]?.result ?? 60));

    if (count > IP_BURST_LIMIT) {
      return {
        allowed: false,
        retryAfterSec: Math.min(60, remainingTtl),
        store: 'redis',
      };
    }

    return { allowed: true, store: 'redis' };
  } catch (err) {
    console.warn(
      'Dağıtık Redis hız sınırı erişim hatası, bellek yedeklemesine düşülüyor:',
      err instanceof Error ? err.message : err
    );
    return { ...checkInMemoryIpBurst(ipHash), store: 'memory' };
  }
}

export interface VerifiedAuthUser {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  token: string;
  claims?: {
    admin?: boolean;
    role?: string;
  };
}

export async function verifyFirebaseAuthUser(req: any): Promise<VerifiedAuthUser | null> {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7).trim();
  if (!token) return null;

  try {
    const adminAuth = getFirebaseAdminAuth();
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded?.uid) return null;
    return {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: decoded.email_verified === true,
      token,
      claims: {
        admin: decoded.admin === true,
        role: typeof decoded.role === 'string' ? decoded.role : undefined,
      },
    };
  } catch (err) {
    console.warn(
      'Firebase ID token doğrulaması başarısız:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

export async function isAuthorizedStaffUser(authUser: VerifiedAuthUser): Promise<boolean> {
  if (
    isVerifiedBootstrapAdminEmail(authUser.email, authUser.emailVerified) ||
    authUser.claims?.admin === true ||
    authUser.claims?.role === 'yonetici' ||
    authUser.claims?.role === 'antrenor'
  ) {
    return true;
  }
  if (!FIREBASE_PROJECT_ID || !authUser.token) return false;

  const base = getFirestoreBaseUrl();
  try {
    const [adminRes, roleRes] = await Promise.all([
      fetch(`${base}/admins/${encodeURIComponent(authUser.uid)}`, {
        headers: { Authorization: `Bearer ${authUser.token}` },
      }),
      fetch(`${base}/userRoles/${encodeURIComponent(authUser.uid)}`, {
        headers: { Authorization: `Bearer ${authUser.token}` },
      }),
    ]);

    if (adminRes.ok) return true;
    if (roleRes.ok) {
      const roleDoc = (await roleRes.json()) as {
        fields?: { rol?: { stringValue?: string } };
      };
      const rol = roleDoc.fields?.rol?.stringValue;
      if (rol === 'yonetici' || rol === 'antrenor') return true;
    }
  } catch {
    return false;
  }
  return false;
}

function getFirestoreBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents`;
}

function getUsageDocumentPath(uid: string, dateStr: string): string {
  return `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/users/${uid}/aiUsage/${dateStr}`;
}

interface FirestoreUsageDoc {
  updateTime?: string;
  fields?: {
    count?: { integerValue?: string; doubleValue?: number };
    windowStart?: { timestampValue?: string };
    windowCount?: { integerValue?: string; doubleValue?: number };
  };
}

export interface UserAiUsageStatus {
  dailyLimit: number;
  usedToday: number;
  remaining: number;
  isLimitReached: boolean;
  burstLimit: number;
  burstUsed: number;
  burstRemaining: number;
  burstResetInSec: number;
  today: string;
}

async function fetchUsageDocument(
  uid: string,
  dateStr: string,
  idToken: string
): Promise<FirestoreUsageDoc | null> {
  if (!FIREBASE_PROJECT_ID || !idToken) {
    throw new Error('Firestore yapılandırması veya kimlik doğrulama belirteci eksik.');
  }

  const url = `${getFirestoreBaseUrl()}/users/${encodeURIComponent(
    uid
  )}/aiUsage/${encodeURIComponent(dateStr)}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Firestore kota okuma hatası (${response.status}): ${errText}`);
  }

  return (await response.json()) as FirestoreUsageDoc;
}

export async function getUserAiUsageStatus(
  uid: string,
  dateStr: string,
  idToken: string
): Promise<UserAiUsageStatus> {
  const doc = await fetchUsageDocument(uid, dateStr, idToken);
  if (!doc) {
    return {
      dailyLimit: DAILY_LIMIT,
      usedToday: 0,
      remaining: DAILY_LIMIT,
      isLimitReached: false,
      burstLimit: BURST_LIMIT,
      burstUsed: 0,
      burstRemaining: BURST_LIMIT,
      burstResetInSec: 0,
      today: dateStr,
    };
  }

  const rawCount = doc.fields?.count?.integerValue ?? doc.fields?.count?.doubleValue ?? 0;
  const usedToday = Math.max(0, Number(rawCount) || 0);
  const remaining = Math.max(0, DAILY_LIMIT - usedToday);

  const windowStartIso = doc.fields?.windowStart?.timestampValue;
  const rawWindowCount =
    doc.fields?.windowCount?.integerValue ?? doc.fields?.windowCount?.doubleValue ?? 0;
  const parsedWindowCount = Math.max(0, Number(rawWindowCount) || 0);

  let burstUsed = 0;
  let burstResetInSec = 0;
  if (windowStartIso) {
    const windowStartMs = Date.parse(windowStartIso);
    if (!Number.isNaN(windowStartMs)) {
      const elapsedMs = Date.now() - windowStartMs;
      if (elapsedMs < BURST_WINDOW_SECONDS * 1000) {
        burstUsed = Math.min(BURST_LIMIT, parsedWindowCount);
        burstResetInSec = Math.max(
          1,
          Math.ceil((windowStartMs + BURST_WINDOW_SECONDS * 1000 - Date.now()) / 1000)
        );
      }
    }
  }

  return {
    dailyLimit: DAILY_LIMIT,
    usedToday,
    remaining,
    isLimitReached: usedToday >= DAILY_LIMIT,
    burstLimit: BURST_LIMIT,
    burstUsed,
    burstRemaining: Math.max(0, BURST_LIMIT - burstUsed),
    burstResetInSec,
    today: dateStr,
  };
}

export type QuotaReservationResult =
  | {
      ok: true;
      usedToday: number;
      remaining: number;
      burstUsed: number;
      burstRemaining: number;
    }
  | {
      ok: false;
      reason: 'DAILY_LIMIT_EXCEEDED' | 'BURST_LIMIT_EXCEEDED' | 'CONTENTION_LIMIT';
      status: 429;
      usedToday: number;
      remaining: number;
      retryAfterSec?: number;
    };

/**
 * Eşzamanlı serverless isteklerde yarış koşulunu (race condition) önlemek için
 * Firestore iyimser kilitleme (currentDocument.exists / updateTime) ile
 * Gemini çağrısından ÖNCE kotayı ve kısa süreli hız sınırını atomik olarak rezerve eder.
 */
export async function reserveUserAiQuotaAtomic(
  uid: string,
  dateStr: string,
  idToken: string
): Promise<QuotaReservationResult> {
  const commitUrl = `${getFirestoreBaseUrl()}:commit`;
  const docName = getUsageDocumentPath(uid, dateStr);
  const MAX_RETRIES = 5;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const existingDoc = await fetchUsageDocument(uid, dateStr, idToken);

    if (!existingDoc) {
      const createRes = await fetch(commitUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          writes: [
            {
              update: {
                name: docName,
                fields: {
                  userId: { stringValue: uid },
                  date: { stringValue: dateStr },
                  count: { integerValue: '1' },
                  windowCount: { integerValue: '1' },
                },
              },
              updateTransforms: [
                { fieldPath: 'windowStart', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
              currentDocument: { exists: false },
            },
          ],
        }),
      });

      if (createRes.ok) {
        return {
          ok: true,
          usedToday: 1,
          remaining: DAILY_LIMIT - 1,
          burstUsed: 1,
          burstRemaining: BURST_LIMIT - 1,
        };
      }

      if (createRes.status === 409 || createRes.status === 400) {
        await new Promise((r) => setTimeout(r, 20 + attempt * 15));
        continue;
      }

      const errText = await createRes.text();
      throw new Error(`Firestore atomik kota oluşturma hatası (${createRes.status}): ${errText}`);
    }

    const rawCount =
      existingDoc.fields?.count?.integerValue ?? existingDoc.fields?.count?.doubleValue ?? 0;
    const currentCount = Math.max(0, Number(rawCount) || 0);

    if (currentCount >= DAILY_LIMIT) {
      return {
        ok: false,
        reason: 'DAILY_LIMIT_EXCEEDED',
        status: 429,
        usedToday: currentCount,
        remaining: 0,
      };
    }

    const windowStartIso = existingDoc.fields?.windowStart?.timestampValue;
    const rawWindowCount =
      existingDoc.fields?.windowCount?.integerValue ??
      existingDoc.fields?.windowCount?.doubleValue ??
      0;
    const currentWindowCount = Math.max(0, Number(rawWindowCount) || 0);
    const windowStartMs = windowStartIso ? Date.parse(windowStartIso) : NaN;
    const now = Date.now();

    const isWindowActive =
      !Number.isNaN(windowStartMs) && now - windowStartMs < (BURST_WINDOW_SECONDS + 2) * 1000;

    if (isWindowActive && currentWindowCount >= BURST_LIMIT) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((windowStartMs + (BURST_WINDOW_SECONDS + 2) * 1000 - now) / 1000)
      );
      return {
        ok: false,
        reason: 'BURST_LIMIT_EXCEEDED',
        status: 429,
        usedToday: currentCount,
        remaining: Math.max(0, DAILY_LIMIT - currentCount),
        retryAfterSec,
      };
    }

    if (!existingDoc.updateTime) {
      throw new Error('Firestore belge sürüm bilgisi (updateTime) alınamadı.');
    }

    const nextCount = currentCount + 1;
    const shouldResetWindow = !isWindowActive || !windowStartIso;
    const nextWindowCount = shouldResetWindow ? 1 : currentWindowCount + 1;

    const writePayload = shouldResetWindow
      ? {
          update: {
            name: docName,
            fields: {
              userId: { stringValue: uid },
              date: { stringValue: dateStr },
              count: { integerValue: String(nextCount) },
              windowCount: { integerValue: '1' },
            },
          },
          updateTransforms: [
            { fieldPath: 'windowStart', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { updateTime: existingDoc.updateTime },
        }
      : {
          update: {
            name: docName,
            fields: {
              userId: { stringValue: uid },
              date: { stringValue: dateStr },
              count: { integerValue: String(nextCount) },
              windowStart: { timestampValue: windowStartIso },
              windowCount: { integerValue: String(nextWindowCount) },
            },
          },
          updateTransforms: [
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { updateTime: existingDoc.updateTime },
        };

    const commitRes = await fetch(commitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ writes: [writePayload] }),
    });

    if (commitRes.ok) {
      return {
        ok: true,
        usedToday: nextCount,
        remaining: Math.max(0, DAILY_LIMIT - nextCount),
        burstUsed: nextWindowCount,
        burstRemaining: Math.max(0, BURST_LIMIT - nextWindowCount),
      };
    }

    if (commitRes.status === 409 || commitRes.status === 400) {
      await new Promise((r) => setTimeout(r, 20 + attempt * 20));
      continue;
    }

    const errText = await commitRes.text();
    throw new Error(`Firestore atomik kota güncelleme hatası (${commitRes.status}): ${errText}`);
  }

  return {
    ok: false,
    reason: 'CONTENTION_LIMIT',
    status: 429,
    usedToday: 0,
    remaining: DAILY_LIMIT,
    retryAfterSec: 2,
  };
}
