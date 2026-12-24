import { conflict, notFound } from '@/domain/errors';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockUser, lockVerificationRequest } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { deleteVerificationRequest } from '@/db/verification-repository';
import { loadVerificationRequest } from './_load-request';

export interface CancelVerificationInput {
  requestId: string;
  actingUser: DomainUser;
}

export async function cancelVerification({
  requestId,
  actingUser,
}: CancelVerificationInput): Promise<void> {
  await withTransaction(async () => {
    await lockUser(actingUser.id);
    await lockVerificationRequest(requestId);
    const request = await loadVerificationRequest(requestId);
    if (request.requestingUserId !== actingUser.id) throw notFound('בקשת האימות לא נמצאה');
    if (request.status !== 'Pending') throw conflict('ניתן לבטל רק בקשה ממתינה');

    await deleteVerificationRequest(requestId);
    await createAuditLog({
      action: 'VERIFICATION_REQUEST_CANCELLED',
      entityType: 'VerificationRequest',
      entityId: requestId,
      userId: actingUser.id,
      metadata: { requestedVerifierId: request.requestedVerifierId },
    });
  });
}
