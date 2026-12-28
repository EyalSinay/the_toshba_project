import type { ContentNode } from '@/domain/content/document';
import type { SnapshotInput } from '@/domain/content/snapshot';
import { conflict } from '@/domain/errors';
import { canRequestMinorChange } from '@/domain/minor-change/rules';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockRevision } from '@/db/locks';
import {
  createMinorChangeRequest,
  findPendingRequestByRevision,
  type DbMinorChangeRequest,
} from '@/db/minor-change-repository';
import { withTransaction } from '@/db/prisma';
import {
  assertRevisionVisible,
  loadRevision,
  toDomainRevision,
} from '@/application/revision/_load-revision';

export interface RequestMinorChangeInput {
  user: DomainUser;
  revisionId: string;
  message?: string;
  title?: string;
  content?: ContentNode;
  snapshotData?: SnapshotInput;
}

export async function requestMinorChange(
  input: RequestMinorChangeInput,
): Promise<DbMinorChangeRequest> {
  const { user, revisionId } = input;
  assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    await lockRevision(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    assertAllowed(canRequestMinorChange(user, toDomainRevision(revision)));
    if (await findPendingRequestByRevision(revisionId)) {
      throw conflict('כבר קיימת בקשה ממתינה לשינוי מינורי בגרסה הזאת');
    }

    const request = await createMinorChangeRequest({
      revisionId,
      requestingUserId: user.id,
      message: input.message,
      title: input.title,
      content: input.content,
      snapshotData: input.snapshotData,
    });
    await createAuditLog({
      action: 'MINOR_CHANGE_REQUESTED',
      entityType: 'MinorChangeRequest',
      entityId: request.id,
      userId: user.id,
      metadata: { revisionId },
    });
    return request;
  });
}
