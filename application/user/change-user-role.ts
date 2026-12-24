import { conflict, forbidden } from '@/domain/errors';
import { USER_ROLE_LABELS } from '@/domain/labels';
import { canManageRoles } from '@/domain/permissions/rules';
import type { DomainUser, UserRole } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { updateUserRole } from '@/db/user-repository';
import { lockTargetUser } from './_lock-target-user';

export interface ChangeUserRoleInput {
  actingUser: DomainUser;
  targetUserId: string;
  newRole: UserRole;
}

export async function changeUserRole({
  actingUser,
  targetUserId,
  newRole,
}: ChangeUserRoleInput): Promise<void> {
  if (!canManageRoles(actingUser.role)) throw forbidden('רק מנהל מערכת יכול לשנות תפקידים');

  await withTransaction(async () => {
    const target = await lockTargetUser(actingUser, targetUserId);
    if (target.status !== 'VerifiedUser') throw conflict('לא ניתן לשנות תפקיד למשתמש לא מאומת');
    if (target.role === newRole) throw conflict('זה כבר התפקיד של המשתמש');

    await updateUserRole(targetUserId, newRole);
    await createAuditLog({
      action: 'USER_ROLE_CHANGED',
      entityType: 'User',
      entityId: targetUserId,
      userId: actingUser.id,
      metadata: { previousRole: target.role, newRole },
    });
    await createNotification({
      userId: targetUserId,
      type: 'ROLE_CHANGED',
      entityType: 'User',
      entityId: targetUserId,
      message: `תפקידך עודכן ל${USER_ROLE_LABELS[newRole]}`,
    });
  });
}
