import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { updateUserStatus } from '@/db/user-repository';
import {
  createUserVerification,
  updateVerificationRequestStatus,
} from '@/db/verification-repository';
import { lockRequestForVerifier } from './_load-request';

export interface ApproveVerificationInput {
  requestId: string;
  actingUser: DomainUser;
}

export async function approveVerification({
  requestId,
  actingUser,
}: ApproveVerificationInput): Promise<void> {
  await withTransaction(async () => {
    const { requestingUserId } = await lockRequestForVerifier(requestId, actingUser);

    await updateVerificationRequestStatus(requestId, 'Approved');
    await updateUserStatus(requestingUserId, 'VerifiedUser');
    await createUserVerification(requestingUserId, actingUser.id);
    await createAuditLog({
      action: 'VERIFICATION_APPROVED',
      entityType: 'VerificationRequest',
      entityId: requestId,
      userId: actingUser.id,
      metadata: { verifiedUserId: requestingUserId },
    });
    await createNotification({
      userId: requestingUserId,
      type: 'VERIFICATION_APPROVED',
      entityType: 'VerificationRequest',
      entityId: requestId,
      message: 'בקשת האימות שלך אושרה',
    });
  });
}
