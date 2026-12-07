import { describe, expect, it } from 'vitest';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  isBootstrapAdminEmail,
  isVerifiedBootstrapAdminEmail,
} from '../../shared/auth/bootstrapAdmin';

describe('bootstrapAdmin helpers', () => {
  it('matches only the configured owner email case-insensitively', () => {
    expect(isBootstrapAdminEmail(BOOTSTRAP_ADMIN_EMAIL)).toBe(true);
    expect(isBootstrapAdminEmail('  AKINOZSOY33@GMAIL.COM ')).toBe(true);
    expect(isBootstrapAdminEmail('member@example.com')).toBe(false);
    expect(isBootstrapAdminEmail(null)).toBe(false);
    expect(isBootstrapAdminEmail(undefined)).toBe(false);
  });

  it('requires emailVerified === true before granting bootstrapped admin authority', () => {
    expect(isVerifiedBootstrapAdminEmail('akinozsoy33@gmail.com', false)).toBe(false);
    expect(isVerifiedBootstrapAdminEmail('akinozsoy33@gmail.com', undefined)).toBe(false);
    expect(isVerifiedBootstrapAdminEmail('akinozsoy33@gmail.com', null)).toBe(false);
    expect(isVerifiedBootstrapAdminEmail('other@example.com', true)).toBe(false);
    expect(isVerifiedBootstrapAdminEmail('akinozsoy33@gmail.com', true)).toBe(true);
    expect(isVerifiedBootstrapAdminEmail('AkinOzsoy33@gmail.com', true)).toBe(true);
  });
});
