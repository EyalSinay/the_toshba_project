import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockUser } from '@/db/locks';
import { createCluster, createResponse, findDefaultClusterForUser } from '@/db/opinion-repository';
import { withTransaction } from '@/db/prisma';
import { assertOwnTargetCluster, loadCurrentRevisionId } from './_load';

export interface CreateResponseInput {
  user: DomainUser;
  articleId: string;
  clusterId?: string;
}

export interface CreateResponseResult {
  responseId: string;
  clusterId: string;
}

async function resolveClusterId(userId: string, requestedId?: string): Promise<string> {
  if (requestedId) {
    await assertOwnTargetCluster(requestedId, userId);
    return requestedId;
  }
  const cluster =
    (await findDefaultClusterForUser(userId)) ??
    (await createCluster({ title: 'ברירת מחדל', ownerUserId: userId, visibility: 'Private' }));
  return cluster.id;
}

export async function createOpinionResponse({
  user,
  articleId,
  clusterId: requestedClusterId,
}: CreateResponseInput): Promise<CreateResponseResult> {
  assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    // Two first responses at once must not create two default clusters.
    await lockUser(user.id);
    const savedAtRevisionId = await loadCurrentRevisionId(articleId);
    const clusterId = await resolveClusterId(user.id, requestedClusterId);

    const response = await createResponse({
      clusterId,
      articleId,
      savedAtRevisionId,
      userId: user.id,
    });
    await createAuditLog({
      action: 'OPINION_RESPONSE_CREATED',
      entityType: 'OpinionResponse',
      entityId: response.id,
      userId: user.id,
      metadata: { clusterId, articleId },
    });
    return { responseId: response.id, clusterId };
  });
}
