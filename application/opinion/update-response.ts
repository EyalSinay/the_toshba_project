import { isDeepStrictEqual } from 'node:util';
import type { ContentNode } from '@/domain/content/document';
import { canEditResponse } from '@/domain/opinion/rules';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockOpinionResponse, lockUser } from '@/db/locks';
import { deleteAgreementsByResponse } from '@/db/opinion-agreement-repository';
import { updateResponseFields, type DbOpinionResponse } from '@/db/opinion-repository';
import { withTransaction } from '@/db/prisma';
import { assertOwnTargetCluster, loadCurrentRevisionId, loadVisibleResponse } from './_load';

export interface UpdateResponseInput {
  user: DomainUser;
  responseId: string;
  content?: ContentNode;
  clusterId?: string;
  published?: boolean;
}

export async function updateOpinionResponse({
  user,
  responseId,
  content,
  clusterId,
  published,
}: UpdateResponseInput): Promise<DbOpinionResponse> {
  // Authors keep the right to withdraw their own words even while unverified.
  const onlyUnpublishes = published === false && content === undefined && clusterId === undefined;
  if (!onlyUnpublishes) assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    await lockUser(user.id);
    await lockOpinionResponse(responseId);
    const response = await loadVisibleResponse(responseId, user.id);
    assertAllowed(canEditResponse(response, user.id));

    const movesCluster = clusterId !== undefined && clusterId !== response.clusterId;
    if (movesCluster) await assertOwnTargetCluster(clusterId, user.id);

    // An agreement was given to the text as it was.
    const textChanges = content !== undefined && !isDeepStrictEqual(content, response.content);
    const removedAgreements = textChanges ? await deleteAgreementsByResponse(responseId) : 0;

    const updated = await updateResponseFields(responseId, {
      content,
      clusterId,
      published,
      // Lets the UI flag responses written for a superseded revision.
      savedAtRevisionId: await loadCurrentRevisionId(response.articleId),
    });
    await createAuditLog({
      action: 'OPINION_RESPONSE_EDITED',
      entityType: 'OpinionResponse',
      entityId: responseId,
      userId: user.id,
      metadata: {
        ...(movesCluster ? { fromClusterId: response.clusterId, toClusterId: clusterId } : {}),
        ...(removedAgreements > 0 ? { removedAgreements } : {}),
      },
    });
    return updated;
  });
}
