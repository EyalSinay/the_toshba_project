import { canDeleteResponse } from '@/domain/opinion/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { deleteResponse } from '@/db/opinion-repository';
import { withTransaction } from '@/db/prisma';
import { loadVisibleResponse } from './_load';

export interface DeleteResponseInput {
  user: DomainUser;
  responseId: string;
}

export async function deleteOpinionResponse({
  user,
  responseId,
}: DeleteResponseInput): Promise<void> {
  await withTransaction(async () => {
    const response = await loadVisibleResponse(responseId, user.id);
    assertAllowed(canDeleteResponse(response, user.id));

    await deleteResponse(responseId);
    await createAuditLog({
      action: 'OPINION_RESPONSE_DELETED',
      entityType: 'OpinionResponse',
      entityId: responseId,
      userId: user.id,
      metadata: { clusterId: response.clusterId, articleId: response.articleId },
    });
  });
}
