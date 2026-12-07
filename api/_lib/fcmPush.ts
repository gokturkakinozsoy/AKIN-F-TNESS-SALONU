import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface PushDispatchStatus {
  attempted: boolean;
  sent: boolean;
  configured: boolean;
  sentCount?: number;
  reason?: string;
}

interface ServiceAccountJson {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

function getFirebaseProjectAndDb(): { projectId: string; databaseId: string } {
  let projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '';
  let databaseId =
    process.env.FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID || '';

  if (!projectId || !databaseId) {
    try {
      const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
          projectId?: string;
          firestoreDatabaseId?: string;
        };
        projectId = projectId || parsed.projectId || '';
        databaseId = databaseId || parsed.firestoreDatabaseId || '(default)';
      }
    } catch {
      // ignore missing config
    }
  }

  return {
    projectId,
    databaseId: databaseId || '(default)',
  };
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function parseServiceAccountFromEnv(): ServiceAccountJson | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ServiceAccountJson;
    if (!parsed.client_email || !parsed.private_key) return null;
    return {
      project_id: parsed.project_id,
      client_email: parsed.client_email,
      private_key: parsed.private_key.replace(/\\n/g, '\n'),
    };
  } catch {
    return null;
  }
}

async function mintGoogleAccessToken(sa: ServiceAccountJson): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(sa.private_key!));

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${signingInput}.${signature}`,
    }).toString(),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`OAuth2 token HTTP ${res.status}: ${txt.slice(0, 120)}`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('Google OAuth2 access_token alınamadı.');
  }
  return data.access_token;
}

interface FirestoreListSubscriptionsResponse {
  documents?: Array<{
    fields?: {
      enabled?: { booleanValue?: boolean };
      fcmToken?: { stringValue?: string };
    };
  }>;
}

async function fetchUserFcmTokens(params: {
  projectId: string;
  databaseId: string;
  recipientUserId: string;
  bearerToken: string;
}): Promise<string[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    params.projectId
  )}/databases/${encodeURIComponent(
    params.databaseId
  )}/documents/users/${encodeURIComponent(params.recipientUserId)}/pushSubscriptions?pageSize=20`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${params.bearerToken}` },
  });
  if (!res.ok) return [];

  const body = (await res.json()) as FirestoreListSubscriptionsResponse;
  const tokens = new Set<string>();
  for (const doc of body.documents || []) {
    const enabled = doc.fields?.enabled?.booleanValue !== false;
    const token = doc.fields?.fcmToken?.stringValue?.trim();
    if (enabled && token && token.length >= 20) {
      tokens.add(token);
    }
  }
  return Array.from(tokens);
}

export async function dispatchFcmPushToUser(params: {
  recipientUserId: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  callerIdToken?: string;
}): Promise<PushDispatchStatus> {
  if (!params.recipientUserId) {
    return {
      attempted: false,
      sent: false,
      configured: Boolean(parseServiceAccountFromEnv()),
      reason: 'Alıcı kullanıcı kimliği belirtilmedi.',
    };
  }

  const sa = parseServiceAccountFromEnv();
  if (!sa) {
    return {
      attempted: true,
      sent: false,
      configured: false,
      reason: 'FIREBASE_SERVICE_ACCOUNT_JSON tanımlı değil.',
    };
  }

  const { projectId: cfgProjectId, databaseId } = getFirebaseProjectAndDb();
  const projectId = sa.project_id || cfgProjectId;
  if (!projectId) {
    return {
      attempted: true,
      sent: false,
      configured: false,
      reason: 'Firebase proje kimliği bulunamadı.',
    };
  }

  try {
    const accessToken = await mintGoogleAccessToken(sa);
    let tokens = await fetchUserFcmTokens({
      projectId,
      databaseId,
      recipientUserId: params.recipientUserId,
      bearerToken: accessToken,
    });

    if (tokens.length === 0 && params.callerIdToken) {
      tokens = await fetchUserFcmTokens({
        projectId,
        databaseId,
        recipientUserId: params.recipientUserId,
        bearerToken: params.callerIdToken,
      });
    }

    if (tokens.length === 0) {
      return {
        attempted: true,
        sent: false,
        configured: true,
        sentCount: 0,
        reason: 'Kullanıcının kayıtlı aktif FCM cihaz belirteci bulunmuyor.',
      };
    }

    let sentCount = 0;
    for (const token of tokens) {
      const fcmRes = await fetch(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: params.title,
                body: params.body,
              },
              data: {
                title: params.title,
                body: params.body,
                url: params.url || '/profil',
                tag: params.tag || 'akin-fitness-push',
              },
              webpush: {
                fcm_options: {
                  link: params.url || '/profil',
                },
              },
            },
          }),
        }
      );
      if (fcmRes.ok) {
        sentCount += 1;
      }
    }

    return {
      attempted: true,
      sent: sentCount > 0,
      configured: true,
      sentCount,
      ...(sentCount === 0 ? { reason: 'FCM gönderimi hiçbir cihaza ulaşamadı.' } : {}),
    };
  } catch (err) {
    return {
      attempted: true,
      sent: false,
      configured: true,
      reason: err instanceof Error ? err.message : 'FCM push gönderimi başarısız oldu.',
    };
  }
}
