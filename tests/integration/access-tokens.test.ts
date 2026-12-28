import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { approveCliLogin } from '@/application/access-token/approve-cli-login';
import { authenticateToken } from '@/application/access-token/authenticate-token';
import { redeemLoginCode } from '@/application/access-token/redeem-login-code';
import { revokeAccessToken } from '@/application/access-token/revoke-access-token';
import { listActiveTokens, recordTokenUse } from '@/db/access-token-repository';
import { db } from '@/db/prisma';
import { challengeOf } from '@/domain/access-token/token';
import type { DomainUser } from '@/domain/types';
import { createUser, race } from './fixtures';

const PAST = new Date('2020-01-01T00:00:00Z');
const verifier = randomUUID();
let user: DomainUser;

beforeEach(async () => {
  // Reading needs no verification.
  user = await createUser('User', 'PendingVerification');
});

/** Approves a login in the browser and returns the code the program gets. */
async function approve(): Promise<string> {
  const url = await approveCliLogin({
    userId: user.id,
    name: 'מחשב',
    port: 4000,
    state: 'state',
    codeChallenge: challengeOf(verifier),
  });
  return new URL(url).searchParams.get('code')!;
}
const connect = async () => redeemLoginCode(await approve(), verifier);
const active = () => listActiveTokens(user.id, new Date());
const change = (data: { expiresAt?: Date; codeExpiresAt?: Date }) =>
  db().accessToken.updateMany({ where: { userId: user.id }, data });

describe('connecting a computer', () => {
  it('gives a token that identifies the user, and stores neither it nor the code', async () => {
    const code = await approve();
    expect(await active()).toEqual([]);
    const { token } = await redeemLoginCode(code, verifier);
    expect(await authenticateToken(token)).toMatchObject({ userId: user.id, recordUse: true });

    const rows = JSON.stringify(await db().accessToken.findMany({ where: { userId: user.id } }));
    expect(rows).not.toContain(token);
    expect(rows).not.toContain(code);
  });

  it('uses the code once, also when two ask together', async () => {
    const code = await approve();
    const result = await race(
      () => redeemLoginCode(code, verifier),
      () => redeemLoginCode(code, verifier),
    );
    expect(result).toEqual({ succeeded: 1, kinds: ['BAD_REQUEST'] });
  });

  it('refuses a code that is late, or in the hands of another program', async () => {
    const code = await approve();
    await expect(redeemLoginCode(code, 'other')).rejects.toMatchObject({ kind: 'BAD_REQUEST' });
    await change({ codeExpiresAt: PAST });
    await expect(redeemLoginCode(code, verifier)).rejects.toMatchObject({ kind: 'BAD_REQUEST' });

    await approve();
    expect(await db().accessToken.count({ where: { userId: user.id } })).toBe(1);
  });
});

describe('a token', () => {
  const REFUSED = { kind: 'UNAUTHORIZED' };

  it('stops working when it expires', async () => {
    const { token } = await connect();
    await change({ expiresAt: PAST });
    await expect(authenticateToken(token)).rejects.toMatchObject(REFUSED);
    expect(await active()).toEqual([]);
  });

  it('is revoked by its owner only', async () => {
    const { token } = await connect();
    const [{ id }] = await active();
    const stranger = await createUser('Admin');
    await expect(revokeAccessToken(id, stranger.id)).rejects.toMatchObject({ kind: 'NOT_FOUND' });
    await authenticateToken(token);

    await revokeAccessToken(id, user.id);
    await expect(authenticateToken(token)).rejects.toMatchObject(REFUSED);
    expect(await active()).toEqual([]);
  });

  it('is not recorded again on the day it was used', async () => {
    const { token } = await connect();
    const { tokenId } = await authenticateToken(token);
    await recordTokenUse(tokenId, new Date());
    expect((await authenticateToken(token)).recordUse).toBe(false);
  });
});
