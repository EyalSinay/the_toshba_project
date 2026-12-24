import { forbidden, notFound } from '@/domain/errors';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { canVerify, validateVerificationTransition } from '@/domain/verification/rules';
import { lockUser, lockVerificationRequest } from '@/db/locks';
import {
  findVerificationRequestById,
  type DbVerificationRequest,
} from '@/db/verification-repository';

export async function loadVerificationRequest(id: string): Promise<DbVerificationRequest> {
  const request = await findVerificationRequestById(id);
  if (!request) throw notFound('בקשת האימות לא נמצאה');
  return request;
}

/** Locks the requester and the request, then checks the verifier may answer it. */
export async function lockRequestForVerifier(
  requestId: string,
  actingUser: DomainUser,
): Promise<DbVerificationRequest> {
  assertAllowed(canVerify(actingUser));
  const { requestingUserId } = await loadVerificationRequest(requestId);
  await lockUser(requestingUserId);
  await lockVerificationRequest(requestId);
  const request = await loadVerificationRequest(requestId);
  if (request.requestedVerifierId !== actingUser.id) {
    throw forbidden('הבקשה הופנתה למאמת אחר');
  }
  assertAllowed(validateVerificationTransition(request.status, 'Approved'));
  return request;
}
