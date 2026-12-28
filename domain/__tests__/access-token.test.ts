import { describe, expect, it } from 'vitest';
import {
  challengeOf,
  createToken,
  isTokenActive,
  loginCallbackUrl,
  shouldRecordUse,
  tokenExpiry,
} from '../access-token/token';

const NOW = new Date('2026-12-28T10:00:00Z');
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

describe('access tokens', () => {
  it('compute the challenge as the standard does', () => {
    // The example of RFC 7636, appendix B.
    expect(challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('are different each time', () => {
    expect(createToken()).toMatch(/^toshba_[\w-]{43}$/);
    expect(createToken()).not.toBe(createToken());
  });

  it('work for 90 days, unless they are revoked', () => {
    const expiresAt = tokenExpiry(NOW);
    expect(expiresAt.toISOString()).toBe('2027-03-28T10:00:00.000Z');
    expect(isTokenActive({ expiresAt, revokedAt: null }, NOW)).toBe(true);
    expect(isTokenActive({ expiresAt, revokedAt: null }, expiresAt)).toBe(false);
    expect(isTokenActive({ expiresAt, revokedAt: NOW }, NOW)).toBe(false);
  });

  it('record their use once a day', () => {
    expect(shouldRecordUse(null, NOW)).toBe(true);
    expect(shouldRecordUse(hoursAgo(23), NOW)).toBe(false);
    expect(shouldRecordUse(hoursAgo(24), NOW)).toBe(true);
  });

  it('are handed over on the computer of the user only', () => {
    const url = new URL(loginCallbackUrl(4000, 'c', 'a&b'));
    expect(url.origin).toBe('http://127.0.0.1:4000');
    expect(url.searchParams.get('state')).toBe('a&b');
  });
});
