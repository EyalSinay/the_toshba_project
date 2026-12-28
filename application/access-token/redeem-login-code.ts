import { redeemCode } from '@/db/access-token-repository';
import { challengeOf, createToken, hashSecret } from '@/domain/access-token/token';
import { badRequest } from '@/domain/errors';

export interface IssuedToken {
  /** Shown this once. Only its hash is stored. */
  token: string;
  name: string;
  expiresAt: Date;
}

export async function redeemLoginCode(code: string, codeVerifier: string): Promise<IssuedToken> {
  const token = createToken();
  const redeemed = await redeemCode({
    codeHash: hashSecret(code),
    codeChallenge: challengeOf(codeVerifier),
    tokenHash: hashSecret(token),
    now: new Date(),
  });
  if (!redeemed) throw badRequest('קוד ההתחברות אינו תקין או שפג תוקפו. יש להתחבר מחדש');
  return { token, ...redeemed };
}
