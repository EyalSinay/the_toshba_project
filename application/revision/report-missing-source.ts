import { forbidden } from '@/domain/errors';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createMissingSource } from '@/db/missing-source-repository';
import { assertRevisionVisible, loadRevision } from './_load-revision';

export interface ReportMissingSourceInput {
  user: DomainUser;
  revisionId: string;
  citationNumber: number;
  text: string;
}

/** Records a source the author cites that the sources list doesn't have. */
export async function reportMissingSource({
  user,
  revisionId,
  citationNumber,
  text,
}: ReportMissingSourceInput) {
  assertAllowed(canContribute(user.status));
  const revision = await loadRevision(revisionId);
  assertRevisionVisible(revision, user.id);
  if (revision.createdByUserId !== user.id) throw forbidden();
  return createMissingSource({ revisionId, citationNumber, text, createdByUserId: user.id });
}
