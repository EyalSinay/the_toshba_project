import { notFound } from '@/domain/errors';
import { canDirectlyVerifyUsers } from '@/domain/permissions/rules';
import type { DomainUser } from '@/domain/types';
import type { DbVerificationRequest } from '@/db/verification-repository';
import { loadVerificationRequest } from './_load-request';

/**
 * A request holds the requester's email and personal message, so only its two
 * parties and the roles that may verify directly can read it.
 */
export async function getVerificationRequest(
  requestId: string,
  viewer: DomainUser,
): Promise<DbVerificationRequest> {
  const request = await loadVerificationRequest(requestId);
  const isParty =
    request.requestingUserId === viewer.id || request.requestedVerifierId === viewer.id;
  if (!isParty && !canDirectlyVerifyUsers(viewer.role)) {
    throw notFound('בקשת האימות לא נמצאה');
  }
  return request;
}
