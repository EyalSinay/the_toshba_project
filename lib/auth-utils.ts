import { cache } from 'react';
import { forbidden, unauthorized } from '@/domain/errors';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type UserRole } from '@/domain/types';
import { findSessionUser, type DbUser } from '@/db/user-repository';
import { auth } from './auth';

export type SessionUser = DbUser;

/**
 * The signed-in user as the database knows them now: role and status come from
 * the row, never from the token. Memoized per rendered request.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const found = await findSessionUser(session.user.id);
  if (!found) return null;
  // Linking a Google account removes the password. A session opened with that
  // password ends with it.
  if (session.provider === 'credentials' && !found.hasPassword) return null;
  return found.user;
});

export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireRole(...roles: UserRole[]): Promise<SessionUser> {
  const user = await requireAuth();
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}

export async function requireVerified(): Promise<SessionUser> {
  const user = await requireAuth();
  assertAllowed(canContribute(user.status));
  return user;
}
