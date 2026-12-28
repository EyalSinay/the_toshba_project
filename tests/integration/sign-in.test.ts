import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { signInWithGoogle, type GoogleProfile } from '@/application/user/sign-in';
import { db } from '@/db/prisma';
import { createUser, race } from './fixtures';

function profile(changes: { email?: string; emailVerified?: boolean } = {}) {
  const email = `${randomUUID()}@example.com`;
  return { googleId: randomUUID(), email, emailVerified: true, name: 'דנה', ...changes };
}

const accountOf = ({ googleId }: GoogleProfile) => db().user.findUnique({ where: { googleId } });

describe('signing in with Google', () => {
  it('creates an unverified regular account once', async () => {
    const dana = profile();
    expect(await race(...Array(3).fill(() => signInWithGoogle(dana)))).toMatchObject({
      succeeded: 3,
    });
    expect(await accountOf(dana)).toMatchObject({
      email: dana.email,
      name: 'דנה',
      role: 'User',
      status: 'PendingVerification',
    });
  });

  it('refuses a new address that Google has not verified', async () => {
    const dana = profile({ emailVerified: false });
    expect(await signInWithGoogle(dana)).toBe(false);
    expect(await accountOf(dana)).toBeNull();
  });

  it('links an existing account by its address, in any letter case', async () => {
    const { id } = await createUser();
    const { email } = await db().user.findUniqueOrThrow({ where: { id } });
    const dana = profile({ email: email.toUpperCase() });
    expect(await signInWithGoogle(dana)).toBe(true);
    expect(await accountOf(dana)).toMatchObject({ id, email });
  });
});

describe('the first admin', () => {
  // The files run one after the other, so this affects no other test.
  beforeEach(async () => {
    await db().user.updateMany({ where: { role: 'Admin' }, data: { role: 'User' } });
  });

  it('is the owner of the configured address, verified and recorded once', async () => {
    const dana = profile();
    const signIn = () => signInWithGoogle(dana, ` ${dana.email.toUpperCase()} `);
    expect(await race(signIn, signIn)).toMatchObject({ succeeded: 2 });

    const account = await accountOf(dana);
    expect(account).toMatchObject({ role: 'Admin', status: 'VerifiedUser' });
    expect(
      await db().auditLog.count({
        where: { entityId: account!.id, action: 'FIRST_ADMIN_GRANTED' },
      }),
    ).toBe(1);
  });

  it('can be someone who already has an account', async () => {
    const dana = profile();
    await signInWithGoogle(dana);
    await signInWithGoogle(dana, dana.email);
    expect(await accountOf(dana)).toMatchObject({ role: 'Admin', status: 'VerifiedUser' });
  });

  it.each([
    ['the configured address is another one', 'someone-else@example.com'],
    ['no address is configured', undefined],
    ['the configured address is empty', ''],
  ])('is not appointed when %s', async (_, adminEmail) => {
    const dana = profile();
    expect(await signInWithGoogle(dana, adminEmail)).toBe(true);
    expect(await accountOf(dana)).toMatchObject({ role: 'User', status: 'PendingVerification' });
  });

  it('is not appointed by an address that Google has not verified', async () => {
    const dana = profile();
    await signInWithGoogle(dana);
    expect(await signInWithGoogle({ ...dana, emailVerified: false }, dana.email)).toBe(true);
    expect(await accountOf(dana)).toMatchObject({ role: 'User' });
  });

  it('is not appointed when there is an admin already', async () => {
    await createUser('Admin');
    const dana = profile();
    await signInWithGoogle(dana, dana.email);
    expect(await accountOf(dana)).toMatchObject({ role: 'User', status: 'PendingVerification' });
  });
});
