import { forbidden } from '@/domain/errors';
import { canManageMinorChangeRequest } from '@/domain/minor-change/rules';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { deleteMinorChangeRequest } from '@/db/minor-change-repository';
import { withTransaction } from '@/db/prisma';
import { toDomainRevision } from '@/application/revision/_load-revision';
import { lockAndLoadPendingRequest } from './_lock-request';

export interface DeleteMinorChangeInput {
  user: DomainUser;
  requestId: string;
}

export async function deleteMinorChange({
  user,
  requestId,
}: DeleteMinorChangeInput): Promise<void> {
  await withTransaction(async () => {
    const { revision } = await lockAndLoadPendingRequest(requestId);
    if (!canManageMinorChangeRequest(user, toDomainRevision(revision))) {
      throw forbidden('רק יוצר הגרסה, מנהל מערכת או מנהל בכיר יכולים למחוק את הבקשה');
    }

    await deleteMinorChangeRequest(requestId);
    await createAuditLog({
      action: 'MINOR_CHANGE_DELETED',
      entityType: 'MinorChangeRequest',
      entityId: requestId,
      userId: user.id,
      metadata: { revisionId: revision.id },
    });
  });
}
