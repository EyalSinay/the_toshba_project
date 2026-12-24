import { forbidden } from '@/domain/errors';
import { canApproveMinorChange } from '@/domain/permissions/rules';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { updateMinorChangeRequestStatus } from '@/db/minor-change-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import { lockAndLoadPendingRequest } from './_lock-request';

export interface RejectMinorChangeInput {
  actingUser: DomainUser;
  requestId: string;
  note?: string;
}

export async function rejectMinorChange({
  actingUser,
  requestId,
  note,
}: RejectMinorChangeInput): Promise<void> {
  if (!canApproveMinorChange(actingUser.role)) throw forbidden();

  await withTransaction(async () => {
    const { request } = await lockAndLoadPendingRequest(requestId);
    await updateMinorChangeRequestStatus(requestId, 'Rejected', actingUser.id, note);

    await createAuditLog({
      action: 'MINOR_CHANGE_REJECTED',
      entityType: 'MinorChangeRequest',
      entityId: requestId,
      userId: actingUser.id,
      metadata: { revisionId: request.revisionId, note: note || null },
    });
    await createNotification({
      userId: request.requestingUserId,
      type: 'MINOR_CHANGE_REJECTED',
      entityType: 'ArticleRevision',
      entityId: request.revisionId,
      message: note ? `בקשת השינוי המינורי נדחתה: ${note}` : 'בקשת השינוי המינורי נדחתה',
    });
  });
}
