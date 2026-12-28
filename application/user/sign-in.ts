import {
  createUser,
  findUserByEmail,
  findUserByGoogleId,
  linkGoogleAccount,
  type DbUser,
} from '@/db/user-repository';
import { lockGoogleSignIn } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { grantFirstAdmin } from './grant-first-admin';

export interface GoogleProfile {
  googleId: string;
  email?: string | null;
  emailVerified: boolean;
  name?: string | null;
}

/** Finds, links or creates the account of a Google identity. False refuses the sign-in. */
export async function signInWithGoogle(
  { googleId, email, emailVerified, name }: GoogleProfile,
  adminEmail?: string,
): Promise<boolean> {
  // An address counts only when Google confirmed who owns it.
  const ownedEmail = emailVerified && email ? email : null;

  return withTransaction(async () => {
    await lockGoogleSignIn(googleId);
    let user = await findUserByGoogleId(googleId);
    if (!user && ownedEmail) user = await linkOrCreate(googleId, ownedEmail, name);
    if (!user) return false;
    if (ownedEmail) await grantFirstAdmin({ user, email: ownedEmail, adminEmail });
    return true;
  });
}

async function linkOrCreate(
  googleId: string,
  email: string,
  name?: string | null,
): Promise<DbUser> {
  const existing = await findUserByEmail(email);
  if (existing) return linkGoogleAccount(existing.id, googleId);
  return createUser({ email, name: name || email.split('@')[0], googleId });
}
