import { createPendingToken, deleteAbandonedTokens } from '@/db/access-token-repository';
import {
  codeExpiry,
  createLoginCode,
  hashSecret,
  loginCallbackUrl,
  tokenExpiry,
} from '@/domain/access-token/token';

export interface ApproveCliLoginInput {
  userId: string;
  /** What the user will recognize the token by. */
  name: string;
  port: number;
  state: string;
  codeChallenge: string;
}

/** Returns the address that hands a one-time code to the program that asked. */
export async function approveCliLogin(input: ApproveCliLoginInput): Promise<string> {
  const { userId, name, port, state, codeChallenge } = input;
  const now = new Date();
  const code = createLoginCode();
  await Promise.all([
    deleteAbandonedTokens(userId, now),
    createPendingToken({
      userId,
      name,
      codeHash: hashSecret(code),
      codeChallenge,
      codeExpiresAt: codeExpiry(now),
      expiresAt: tokenExpiry(now),
    }),
  ]);
  return loginCallbackUrl(port, code, state);
}
