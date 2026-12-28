import { notFound } from '@/domain/errors';
import { isRevisionVisible } from '@/domain/revision/visibility';
import type { DomainRevision } from '@/domain/types';
import { findRevisionById, type DbRevision } from '@/db/revision-repository';

export async function loadRevision(id: string): Promise<DbRevision> {
  const revision = await findRevisionById(id);
  if (!revision) throw notFound('הגרסה לא נמצאה');
  return revision;
}

/** Another user's draft must look exactly like a revision that doesn't exist. */
export function assertRevisionVisible(
  revision: Pick<DbRevision, 'status' | 'createdByUserId'>,
  viewerId: string | null,
): void {
  if (!isRevisionVisible(revision, viewerId)) throw notFound('הגרסה לא נמצאה');
}

export function toDomainRevision(revision: DbRevision): DomainRevision {
  return {
    id: revision.id,
    articleId: revision.articleId,
    status: revision.status,
    createdByUserId: revision.createdByUserId,
  };
}
