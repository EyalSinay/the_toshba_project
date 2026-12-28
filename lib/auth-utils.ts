import { cache } from 'react';
import { forbidden, unauthorized } from '@/domain/errors';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type UserRole } from '@/domain/types';
import { findUserById, type DbUser } from '@/db/user-repository';
import { auth } from './auth';

export type SessionUser = DbUser;

/**
 * The signed-in user as the database knows them now: role and status come from
 * the row, never from the token. Memoized per rendered request.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth();
  // A session that Google did not open is from before it was the only way in.
  if (!session?.user?.id || session.provider !== 'google') return null;
  return findUserById(session.user.id);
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
