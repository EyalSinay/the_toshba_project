import { canRejectRevision } from '@/domain/revision/approval';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockRevisionAndArticle } from '@/db/locks';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { rejectPendingRequestsOfRevisions } from '@/db/minor-change-repository';
import { updateRevisionStatus } from '@/db/revision-repository';
import { assertRevisionVisible, loadRevision, toDomainRevision } from './_load-revision';

export interface RejectRevisionInput {
  user: DomainUser;
  revisionId: string;
  note?: string;
}

export async function rejectRevision({
  user,
  revisionId,
  note,
}: RejectRevisionInput): Promise<void> {
  await withTransaction(async () => {
    await lockRevisionAndArticle(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    assertAllowed(canRejectRevision(user, toDomainRevision(revision), note));

    await updateRevisionStatus(revisionId, 'Rejected');
    // Once the revision is no longer Pending, its open minor change can't be applied.
    await rejectPendingRequestsOfRevisions([revisionId]);
    await createAuditLog({
      action: 'REVISION_REJECTED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      userId: user.id,
      metadata: { rejectedByRole: user.role, note: note || null },
    });
    await createNotification({
      userId: revision.createdByUserId,
      type: 'REVISION_REJECTED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      message: note ? `הגרסה שלך נדחתה. הערה: ${note}` : 'הגרסה שלך נדחתה.',
    });
  });
}
