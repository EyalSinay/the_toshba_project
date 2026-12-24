import { notFound } from '@/domain/errors';
import { validateMinorChangeTransition } from '@/domain/minor-change/rules';
import { assertAllowed } from '@/domain/types';
import { lockRevision } from '@/db/locks';
import {
  findMinorChangeRequestById,
  type DbMinorChangeRequest,
} from '@/db/minor-change-repository';
import type { DbRevision } from '@/db/revision-repository';
import { loadRevision } from '@/application/revision/_load-revision';

async function findRequest(requestId: string): Promise<DbMinorChangeRequest> {
  const request = await findMinorChangeRequestById(requestId);
  if (!request) throw notFound('הבקשה לשינוי מינורי לא נמצאה');
  return request;
}

/**
 * Locks the request's revision, which serializes everything that touches it,
 * and returns the request as it is after the lock. Fails if it is not pending.
 */
export async function lockAndLoadPendingRequest(
  requestId: string,
): Promise<{ request: DbMinorChangeRequest; revision: DbRevision }> {
  const { revisionId } = await findRequest(requestId);
  await lockRevision(revisionId);
  const request = await findRequest(requestId);
  assertAllowed(validateMinorChangeTransition(request.status, 'Approved'));
  return { request, revision: await loadRevision(revisionId) };
}
