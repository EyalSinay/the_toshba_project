import { conflict, forbidden } from '@/domain/errors';
import { canRevokeVerification } from '@/domain/permissions/rules';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { updateUserStatus } from '@/db/user-repository';
import { lockTargetUser } from '@/application/user/_lock-target-user';

export interface RevokeVerificationInput {
  actingUser: DomainUser;
  targetUserId: string;
}

export async function revokeVerification({
  actingUser,
  targetUserId,
}: RevokeVerificationInput): Promise<void> {
  if (!canRevokeVerification(actingUser.role)) throw forbidden();

  await withTransaction(async () => {
    const target = await lockTargetUser(actingUser, targetUserId);
    if (target.status !== 'VerifiedUser') throw conflict('המשתמש אינו מאומת');
    if (target.role !== 'User') {
      throw conflict('לא ניתן לבטל אימות של בעל תפקיד. יש להחזיר אותו קודם לתפקיד משתמש');
    }

    await updateUserStatus(targetUserId, 'PendingVerification');
    await createAuditLog({
      action: 'VERIFICATION_REVOKED_BY_ADMIN',
      entityType: 'User',
      entityId: targetUserId,
      userId: actingUser.id,
      metadata: { actingRole: actingUser.role },
    });
    await createNotification({
      userId: targetUserId,
      type: 'VERIFICATION_REVOKED',
      entityType: 'User',
      entityId: targetUserId,
      message: 'אימות חשבונך בוטל על ידי הנהלת המערכת',
    });
  });
}
