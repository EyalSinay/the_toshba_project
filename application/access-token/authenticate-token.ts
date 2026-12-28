import { findTokenByHash } from '@/db/access-token-repository';
import { hashSecret, isTokenActive, shouldRecordUse } from '@/domain/access-token/token';
import { unauthorized } from '@/domain/errors';

export interface AuthenticatedToken {
  tokenId: string;
  userId: string;
  /** Whether this use should be written down. */
  recordUse: boolean;
}

export async function authenticateToken(token: string): Promise<AuthenticatedToken> {
  const now = new Date();
  const found = await findTokenByHash(hashSecret(token));
  if (!found || !isTokenActive(found, now)) {
    throw unauthorized('ההתחברות פגה או בוטלה. יש להתחבר מחדש');
  }
  return {
    tokenId: found.id,
    userId: found.userId,
    recordUse: shouldRecordUse(found.lastUsedAt, now),
  };
}
