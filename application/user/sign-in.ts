import bcrypt from 'bcryptjs';
import {
  createUser,
  findCredentialsByEmail,
  findUserByEmail,
  findUserByGoogleId,
  linkGoogleAccount,
  type DbUser,
} from '@/db/user-repository';

// Hash of a random value nobody holds. Comparing against it makes an unknown
// address take as long as a wrong password, so timing doesn't reveal accounts.
const UNUSED_HASH = '$2b$12$ZLKmMdDJ7fSAMbI7KUddGOfMxACiFJW/NXaVQgPu0OMFytVUdAbU2';

export async function verifyCredentials(
  email: unknown,
  password: unknown,
): Promise<Pick<DbUser, 'id' | 'email' | 'name'> | null> {
  if (typeof email !== 'string' || typeof password !== 'string') return null;
  if (!email || !password) return null;

  const user = await findCredentialsByEmail(email);
  const matches = await bcrypt.compare(password, user?.password ?? UNUSED_HASH);
  if (!user?.password || !matches) return null;
  return { id: user.id, email: user.email, name: user.name };
}

export interface GoogleProfile {
  googleId: string;
  email?: string | null;
  emailVerified: boolean;
  name?: string | null;
}

/** Finds, links or creates the account of a Google identity. False refuses the sign-in. */
export async function signInWithGoogle({
  googleId,
  email,
  emailVerified,
  name,
}: GoogleProfile): Promise<boolean> {
  if (await findUserByGoogleId(googleId)) return true;
  // Matching by address is only safe when Google confirmed who owns it.
  if (!email || !emailVerified) return false;

  const existing = await findUserByEmail(email);
  if (existing) await linkGoogleAccount(existing.id, googleId);
  else await createUser({ email, name: name || email.split('@')[0], googleId });
  return true;
}
