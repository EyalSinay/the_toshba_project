import { conflict, forbidden } from '@/domain/errors';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { listImagesByRevision } from '@/db/image-repository';
import { lockRevisionAndArticle } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { deleteRevision } from '@/db/revision-repository';
import { removeStoredImage } from '@/lib/image-storage';
import { assertRevisionVisible, loadRevision } from './_load-revision';

export interface DeleteDraftInput {
  user: DomainUser;
  revisionId: string;
}

export async function deleteDraft({ user, revisionId }: DeleteDraftInput): Promise<void> {
  const images = await withTransaction(async () => {
    await lockRevisionAndArticle(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    if (revision.createdByUserId !== user.id) {
      throw forbidden('רק יוצר הגרסה יכול למחוק אותה');
    }
    if (revision.status !== 'Draft') throw conflict('ניתן למחוק רק טיוטה');

    const draftImages = await listImagesByRevision(revisionId);
    await createAuditLog({
      action: 'DRAFT_DELETED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      userId: user.id,
    });
    await deleteRevision(revisionId);
    return draftImages;
  });
  // Only after the commit, so a rolled-back delete never loses the files.
  await Promise.all(images.map((image) => removeStoredImage(image.url)));
}
