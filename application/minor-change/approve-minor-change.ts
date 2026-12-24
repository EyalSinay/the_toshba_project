import { conflict, forbidden } from '@/domain/errors';
import { canApproveMinorChange } from '@/domain/permissions/rules';
import { assertTextUnchanged } from '@/domain/revision/text-version';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { updateMinorChangeRequestStatus } from '@/db/minor-change-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { updateRevisionContent, type SnapshotInput } from '@/db/revision-repository';
import { lockAndLoadPendingRequest } from './_lock-request';

export interface ApproveMinorChangeInput {
  actingUser: DomainUser;
  requestId: string;
  /** The version of the proposal and of the revision that the reviewer saw. */
  version?: string;
}

/**
 * Applies the proposed text to the pending revision and keeps its agreements.
 * The article changes only later, when the revision itself is approved.
 */
export async function approveMinorChange({
  actingUser,
  requestId,
  version,
}: ApproveMinorChangeInput): Promise<void> {
  if (!canApproveMinorChange(actingUser.role)) throw forbidden();

  await withTransaction(async () => {
    const { request, revision } = await lockAndLoadPendingRequest(requestId);
    if (revision.status !== 'Pending') {
      throw conflict('הגרסה כבר אינה ממתינה לאישור, ולכן לא ניתן להחיל עליה שינוי');
    }
    assertTextUnchanged(version, request, revision);

    await updateMinorChangeRequestStatus(requestId, 'Approved', actingUser.id);

    const hasContentChanges = !!(request.title || request.content || request.snapshotData);
    if (hasContentChanges) {
      await updateRevisionContent(revision.id, {
        title: request.title ?? revision.title,
        content: request.content ?? revision.content,
        snapshot: (request.snapshotData ?? {}) as SnapshotInput,
      });
    }

    await createAuditLog({
      action: 'MINOR_CHANGE_APPROVED',
      entityType: 'MinorChangeRequest',
      entityId: requestId,
      userId: actingUser.id,
      metadata: { revisionId: revision.id, hasContentChanges },
    });
    await createNotification({
      userId: request.requestingUserId,
      type: 'MINOR_CHANGE_APPROVED',
      entityType: 'ArticleRevision',
      entityId: revision.id,
      message: 'בקשת השינוי המינורי אושרה והשינויים הוחלו על הגרסה',
    });
  });
}
