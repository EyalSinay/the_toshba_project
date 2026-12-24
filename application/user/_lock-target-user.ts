import { badRequest, notFound } from '@/domain/errors';
import type { DomainUser } from '@/domain/types';
import { lockUser } from '@/db/locks';
import { findUserById, type DbUser } from '@/db/user-repository';

/** Locks the user an admin is about to change. Admins never act on themselves. */
export async function lockTargetUser(
  actingUser: DomainUser,
  targetUserId: string,
): Promise<DbUser> {
  if (actingUser.id === targetUserId) throw badRequest('לא ניתן לבצע פעולה זו על המשתמש שלך');
  await lockUser(targetUserId);
  const user = await findUserById(targetUserId);
  if (!user) throw notFound('המשתמש לא נמצא');
  return user;
}
