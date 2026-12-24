import { conflict, forbidden } from '@/domain/errors';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockRevision } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { deleteRevision } from '@/db/revision-repository';
import { assertRevisionVisible, loadRevision } from './_load-revision';

export interface DeleteDraftInput {
  user: DomainUser;
  revisionId: string;
}

export async function deleteDraft({ user, revisionId }: DeleteDraftInput): Promise<void> {
  await withTransaction(async () => {
    await lockRevision(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    if (revision.createdByUserId !== user.id) {
      throw forbidden('רק יוצר הגרסה יכול למחוק אותה');
    }
    if (revision.status !== 'Draft') throw conflict('ניתן למחוק רק טיוטה');

    await createAuditLog({
      action: 'DRAFT_DELETED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      userId: user.id,
    });
    await deleteRevision(revisionId);
  });
}
