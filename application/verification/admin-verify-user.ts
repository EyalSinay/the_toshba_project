import { conflict, forbidden } from '@/domain/errors';
import { canDirectlyVerifyUsers } from '@/domain/permissions/rules';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { updateUserStatus } from '@/db/user-repository';
import {
  createUserVerification,
  findPendingRequestByRequester,
  updateVerificationRequestStatus,
} from '@/db/verification-repository';
import { lockTargetUser } from '@/application/user/_lock-target-user';

export interface AdminVerifyUserInput {
  actingUser: DomainUser;
  targetUserId: string;
}

export async function adminVerifyUser({
  actingUser,
  targetUserId,
}: AdminVerifyUserInput): Promise<void> {
  if (!canDirectlyVerifyUsers(actingUser.role)) throw forbidden();

  await withTransaction(async () => {
    const target = await lockTargetUser(actingUser, targetUserId);
    if (target.status === 'VerifiedUser') throw conflict('המשתמש כבר מאומת');

    await updateUserStatus(targetUserId, 'VerifiedUser');
    await createUserVerification(targetUserId, actingUser.id);
    const pendingRequest = await findPendingRequestByRequester(targetUserId);
    if (pendingRequest) await updateVerificationRequestStatus(pendingRequest.id, 'Approved');

    await createAuditLog({
      action: 'VERIFICATION_GRANTED_BY_ADMIN',
      entityType: 'User',
      entityId: targetUserId,
      userId: actingUser.id,
      metadata: { actingRole: actingUser.role, closedRequestId: pendingRequest?.id ?? null },
    });
    await createNotification({
      userId: targetUserId,
      type: 'VERIFICATION_APPROVED',
      entityType: 'User',
      entityId: targetUserId,
      message: 'חשבונך אומת על ידי הנהלת המערכת',
    });
  });
}
