import { db } from './prisma';

export interface DbAccessToken {
  id: string;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  expiresAt: Date;
}

/** A token that was approved in the browser, and waits for the program to collect it. */
export async function createPendingToken(data: {
  userId: string;
  name: string;
  codeHash: string;
  codeChallenge: string;
  codeExpiresAt: Date;
  expiresAt: Date;
}): Promise<void> {
  await db().accessToken.create({ data, select: { id: true } });
}

/** Removes logins that were approved and never completed. */
export async function deleteAbandonedTokens(userId: string, now: Date): Promise<void> {
  await db().accessToken.deleteMany({
    where: { userId, tokenHash: null, codeExpiresAt: { lte: now } },
  });
}

/**
 * Trades a code for a token in one statement, so of two requests with the same
 * code only one succeeds. Returns null when the code is not good.
 */
export async function redeemCode(data: {
  codeHash: string;
  codeChallenge: string;
  tokenHash: string;
  now: Date;
}): Promise<{ name: string; expiresAt: Date } | null> {
  const { codeHash, codeChallenge, tokenHash, now } = data;
  const [token] = await db().accessToken.updateManyAndReturn({
    where: { codeHash, codeChallenge, codeExpiresAt: { gt: now }, revokedAt: null },
    data: { tokenHash, codeHash: null, codeChallenge: null, codeExpiresAt: null },
    select: { name: true, expiresAt: true },
  });
  return token ?? null;
}

export async function findTokenByHash(tokenHash: string) {
  return db().accessToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, lastUsedAt: true, expiresAt: true, revokedAt: true },
  });
}

export async function recordTokenUse(id: string, now: Date): Promise<void> {
  await db().accessToken.updateMany({ where: { id }, data: { lastUsedAt: now } });
}

export async function listActiveTokens(userId: string, now: Date): Promise<DbAccessToken[]> {
  return db().accessToken.findMany({
    where: { userId, tokenHash: { not: null }, revokedAt: null, expiresAt: { gt: now } },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true, expiresAt: true },
    orderBy: { createdAt: 'desc' },
  });
}

/** Returns whether the user had such a token. */
export async function revokeToken(id: string, userId: string, now: Date): Promise<boolean> {
  const { count } = await db().accessToken.updateMany({
    where: { id, userId, revokedAt: null },
    data: { revokedAt: now },
  });
  return count > 0;
}
