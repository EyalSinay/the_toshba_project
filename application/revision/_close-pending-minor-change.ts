import {
  findPendingRequestByRevision,
  updateMinorChangeRequestStatus,
} from '@/db/minor-change-repository';

/**
 * Rejects the revision's open minor change request, if any. Called when the
 * revision leaves the Pending status, after which the request can't be applied.
 */
export async function closePendingMinorChange(revisionId: string): Promise<void> {
  const request = await findPendingRequestByRevision(revisionId);
  if (request) await updateMinorChangeRequestStatus(request.id, 'Rejected');
}
