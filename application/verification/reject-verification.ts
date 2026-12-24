import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { updateVerificationRequestStatus } from '@/db/verification-repository';
import { lockRequestForVerifier } from './_load-request';

export interface RejectVerificationInput {
  requestId: string;
  actingUser: DomainUser;
}

export async function rejectVerification({
  requestId,
  actingUser,
}: RejectVerificationInput): Promise<void> {
  await withTransaction(async () => {
    const { requestingUserId } = await lockRequestForVerifier(requestId, actingUser);

    await updateVerificationRequestStatus(requestId, 'Rejected');
    await createAuditLog({
      action: 'VERIFICATION_REJECTED',
      entityType: 'VerificationRequest',
      entityId: requestId,
      userId: actingUser.id,
      metadata: { requestingUserId },
    });
    await createNotification({
      userId: requestingUserId,
      type: 'VERIFICATION_REJECTED',
      entityType: 'VerificationRequest',
      entityId: requestId,
      message: 'בקשת האימות שלך נדחתה',
    });
  });
}
