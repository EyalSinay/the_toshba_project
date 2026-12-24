import { badRequest, conflict } from '@/domain/errors';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { canRequestVerification } from '@/domain/verification/rules';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockUser } from '@/db/locks';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { findUserById } from '@/db/user-repository';
import {
  createVerificationRequest,
  findPendingRequestByRequester,
} from '@/db/verification-repository';

export interface RequestVerificationInput {
  requestingUser: DomainUser;
  requestedVerifierId: string;
  message: string;
}

export interface RequestVerificationResult {
  requestId: string;
}

export async function requestVerification({
  requestingUser,
  requestedVerifierId,
  message,
}: RequestVerificationInput): Promise<RequestVerificationResult> {
  assertAllowed(canRequestVerification(requestingUser));
  if (requestedVerifierId === requestingUser.id) throw badRequest('לא ניתן לבקש אימות מעצמך');

  return withTransaction(async () => {
    // One pending request per user, also when two are sent at once.
    await lockUser(requestingUser.id);
    const verifier = await findUserById(requestedVerifierId);
    if (verifier?.status !== 'VerifiedUser') {
      throw badRequest('יש לבחור מאמת שהוא משתמש מאומת');
    }
    if (await findPendingRequestByRequester(requestingUser.id)) {
      throw conflict('כבר יש לך בקשת אימות ממתינה');
    }

    const request = await createVerificationRequest({
      requestingUserId: requestingUser.id,
      requestedVerifierId,
      message,
    });
    await createNotification({
      userId: requestedVerifierId,
      type: 'VERIFICATION_REQUEST',
      entityType: 'VerificationRequest',
      entityId: request.id,
      message: 'קיבלת בקשת אימות חדשה',
    });
    await createAuditLog({
      action: 'VERIFICATION_REQUEST_CREATED',
      entityType: 'VerificationRequest',
      entityId: request.id,
      userId: requestingUser.id,
    });
    return { requestId: request.id };
  });
}
