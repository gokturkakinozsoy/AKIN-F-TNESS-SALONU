export const BOOTSTRAP_ADMIN_EMAIL = 'akinozsoy33@gmail.com';

export function isBootstrapAdminEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
}

export function isVerifiedBootstrapAdminEmail(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  return emailVerified === true && isBootstrapAdminEmail(email);
}
