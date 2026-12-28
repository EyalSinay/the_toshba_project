import type { DomainRevision } from '../types';

/** A draft is private to its author, whatever the role of the viewer is. */
export function isRevisionVisible(
  revision: Pick<DomainRevision, 'status' | 'createdByUserId'>,
  viewerId: string | null,
): boolean {
  return revision.status !== 'Draft' || revision.createdByUserId === viewerId;
}
