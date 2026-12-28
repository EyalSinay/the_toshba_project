import type { ContentNode } from '@/domain/content/document';
import type { SnapshotInput } from '@/domain/content/snapshot';
import { canContribute } from '@/domain/permissions/rules';
import { canEditRevision, getEditPolicy, type EditPolicy } from '@/domain/revision/editing';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { countAgreementsByRevision, deleteAgreementsByRevision } from '@/db/agreement-repository';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockRevision } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { updateRevisionContent } from '@/db/revision-repository';
import { assertRevisionVisible, loadRevision, toDomainRevision } from './_load-revision';

export interface UpdateRevisionInput {
  user: DomainUser;
  revisionId: string;
  title: string;
  /** Omit to change the other fields only. */
  content?: ContentNode;
  snapshot: SnapshotInput;
}

export interface UpdateRevisionResult {
  editPolicy: EditPolicy;
}

export async function updateRevision(input: UpdateRevisionInput): Promise<UpdateRevisionResult> {
  const { user, revisionId } = input;
  assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    await lockRevision(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    assertAllowed(canEditRevision(toDomainRevision(revision), user.id));

    const editPolicy = getEditPolicy(await countAgreementsByRevision(revisionId));
    await updateRevisionContent(revisionId, {
      title: input.title,
      content: input.content,
      snapshot: input.snapshot,
    });
    if (editPolicy.willResetAgreements) await deleteAgreementsByRevision(revisionId);

    await createAuditLog({
      action: 'REVISION_EDITED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      userId: user.id,
      metadata: { willResetAgreements: editPolicy.willResetAgreements },
    });
    return { editPolicy };
  });
}
