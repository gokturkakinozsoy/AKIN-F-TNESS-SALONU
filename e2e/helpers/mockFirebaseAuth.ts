import { expect, type Page } from '@playwright/test';

export interface MockAuthUserOptions {
  uid?: string;
  email?: string;
  displayName?: string;
  emailVerified?: boolean;
  failSignIn?: boolean;
  abortFirestore?: boolean;
}

function toBase64Url(input: object): string {
  return Buffer.from(JSON.stringify(input), 'utf8').toString('base64url');
}

export function createSyntheticFirebaseJwt(
  uid: string,
  email: string,
  displayName: string,
  emailVerified = true
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = toBase64Url({ alg: 'RS256', typ: 'JWT', kid: 'e2e-test-key' });
  const payload = toBase64Url({
    iss: 'https://securetoken.google.com/akin-fitness-e2e',
    aud: 'akin-fitness-e2e',
    auth_time: nowSec,
    user_id: uid,
    sub: uid,
    iat: nowSec,
    exp: nowSec + 3600,
    email,
    email_verified: emailVerified,
    name: displayName,
    firebase: {
      identities: { email: [email] },
      sign_in_provider: 'password',
    },
  });
  return `${header}.${payload}.e2e-signature`;
}

export async function installFirebaseAuthMocks(
  page: Page,
  options: MockAuthUserOptions = {}
): Promise<string> {
  const uid = options.uid ?? 'e2e_user_1';
  const email = options.email ?? 'e2e@akinfitness.test';
  const displayName = options.displayName ?? 'E2E Sporcu';
  const emailVerified = options.emailVerified ?? true;
  const idToken = createSyntheticFirebaseJwt(uid, email, displayName, emailVerified);

  await page.route('**/identitytoolkit.googleapis.com/**', async (route) => {
    const url = route.request().url();

    if (url.includes('accounts:signInWithPassword')) {
      if (options.failSignIn) {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 400,
              message: 'INVALID_LOGIN_CREDENTIALS',
              errors: [
                {
                  message: 'INVALID_LOGIN_CREDENTIALS',
                  domain: 'global',
                  reason: 'invalid',
                },
              ],
            },
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          kind: 'identitytoolkit#VerifyPasswordResponse',
          localId: uid,
          email,
          displayName,
          idToken,
          registered: true,
          refreshToken: 'e2e-refresh-token',
          expiresIn: '3600',
        }),
      });
      return;
    }

    if (url.includes('accounts:lookup')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          kind: 'identitytoolkit#GetAccountInfoResponse',
          users: [
            {
              localId: uid,
              email,
              displayName,
              emailVerified,
              providerUserInfo: [
                {
                  providerId: 'password',
                  displayName,
                  email,
                  rawId: email,
                },
              ],
              validSince: '1700000000',
              lastLoginAt: String(Date.now()),
              createdAt: '1700000000000',
            },
          ],
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.route('**/securetoken.googleapis.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: idToken,
        expires_in: '3600',
        token_type: 'Bearer',
        refresh_token: 'e2e-refresh-token',
        id_token: idToken,
        user_id: uid,
        project_id: 'akin-fitness-e2e',
      }),
    });
  });

  if (options.abortFirestore !== false) {
    await page.route('**/firestore.googleapis.com/**', async (route) => {
      await route.abort('internetdisconnected');
    });
  }

  return idToken;
}

export async function signInThroughUi(
  page: Page,
  options: MockAuthUserOptions = {}
): Promise<string> {
  const email = options.email ?? 'e2e@akinfitness.test';
  const displayName = options.displayName ?? 'E2E Sporcu';
  const token = await installFirebaseAuthMocks(page, {
    ...options,
    email,
    displayName,
  });

  await page.goto('/giris');
  await page.getByLabel(/^E-posta$/i).fill(email);
  await page.getByLabel(/^Şifre$/i).fill('GucluSifre123!');
  await page.getByRole('button', { name: 'Giriş yap' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('button', { name: new RegExp(displayName, 'i') })
  ).toBeVisible();

  return token;
}
