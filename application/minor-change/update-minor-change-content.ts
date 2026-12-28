import type { ContentNode } from '@/domain/content/document';
import type { SnapshotInput } from '@/domain/content/snapshot';
import { forbidden } from '@/domain/errors';
import { canManageMinorChangeRequest } from '@/domain/minor-change/rules';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import {
  updateMinorChangeRequestContent,
  type DbMinorChangeRequest,
} from '@/db/minor-change-repository';
import { withTransaction } from '@/db/prisma';
import { toDomainRevision } from '@/application/revision/_load-revision';
import { lockAndLoadPendingRequest } from './_lock-request';

export interface UpdateMinorChangeContentInput {
  user: DomainUser;
  requestId: string;
  title?: string;
  content?: ContentNode;
  snapshotData?: SnapshotInput;
  message?: string;
}

export async function updateMinorChangeContent(
  input: UpdateMinorChangeContentInput,
): Promise<DbMinorChangeRequest> {
  const { user, requestId } = input;
  assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    const { request, revision } = await lockAndLoadPendingRequest(requestId);
    if (!canManageMinorChangeRequest(user, toDomainRevision(revision))) {
      throw forbidden('רק יוצר הגרסה, מנהל מערכת או מנהל בכיר יכולים לערוך את הבקשה');
    }

    const updated = await updateMinorChangeRequestContent(requestId, {
      title: input.title,
      content: input.content,
      snapshotData: input.snapshotData,
      message: input.message,
    });
    await createAuditLog({
      action: 'MINOR_CHANGE_UPDATED',
      entityType: 'MinorChangeRequest',
      entityId: requestId,
      userId: user.id,
      metadata: { revisionId: request.revisionId },
    });
    return updated;
  });
}
