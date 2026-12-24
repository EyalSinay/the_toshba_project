import { canRequestMinorChange } from '@/domain/minor-change/rules';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createMissingSource } from '@/db/missing-source-repository';
import { assertRevisionVisible, loadRevision, toDomainRevision } from './_load-revision';

export interface ReportMissingSourceInput {
  user: DomainUser;
  revisionId: string;
  citationNumber: number;
  text: string;
}

/** Records a source that the text cites and the sources list doesn't have. */
export async function reportMissingSource({
  user,
  revisionId,
  citationNumber,
  text,
}: ReportMissingSourceInput) {
  assertAllowed(canContribute(user.status));
  const revision = await loadRevision(revisionId);
  assertRevisionVisible(revision, user.id);
  // Whoever may propose a minor change to the text may also cite in it.
  if (revision.createdByUserId !== user.id) {
    assertAllowed(canRequestMinorChange(user, toDomainRevision(revision)));
  }
  return createMissingSource({ revisionId, citationNumber, text, createdByUserId: user.id });
}
