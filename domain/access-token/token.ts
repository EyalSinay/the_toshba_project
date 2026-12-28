import { createHash, randomBytes } from 'node:crypto';

const DAY_MS = 24 * 60 * 60 * 1000;
const TOKEN_LIFETIME_MS = 90 * DAY_MS;
/** Long enough for a slow browser, and useless to whoever finds it later. */
const CODE_LIFETIME_MS = 5 * 60 * 1000;
/** Makes a token that leaked into a file easy to recognize. */
const TOKEN_PREFIX = 'toshba_';

/** 256 random bits, which can't be guessed, so a plain hash is enough to store them. */
function randomSecret(): string {
  return randomBytes(32).toString('base64url');
}

export const createLoginCode = randomSecret;
export const createToken = () => `${TOKEN_PREFIX}${randomSecret()}`;

export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('base64url');
}

/**
 * PKCE, method S256: the program sends the challenge first and the verifier
 * with the code, so a code that someone else caught is worth nothing.
 */
export const challengeOf = hashSecret;

export const codeExpiry = (now: Date) => new Date(now.getTime() + CODE_LIFETIME_MS);
export const tokenExpiry = (now: Date) => new Date(now.getTime() + TOKEN_LIFETIME_MS);

export function isTokenActive(
  token: { expiresAt: Date; revokedAt: Date | null },
  now: Date,
): boolean {
  return token.revokedAt === null && token.expiresAt > now;
}

/** The last use is kept by the day, so that reading doesn't write each time. */
export function shouldRecordUse(lastUsedAt: Date | null, now: Date): boolean {
  return lastUsedAt === null || now.getTime() - lastUsedAt.getTime() >= DAY_MS;
}

/** The program listens on the user's own computer, and nowhere else. */
export function loginCallbackUrl(port: number, code: string, state: string): string {
  const url = new URL(`http://127.0.0.1:${port}/callback`);
  url.searchParams.set('code', code);
  url.searchParams.set('state', state);
  return url.toString();
}
