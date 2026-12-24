import { conflict, invalid } from '@/domain/errors';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockUser } from '@/db/locks';
import {
  countClustersByUser,
  deleteCluster,
  reassignResponsesBetweenClusters,
} from '@/db/opinion-repository';
import { withTransaction } from '@/db/prisma';
import { assertOwnTargetCluster, loadOwnCluster } from './_load';

export interface DeleteClusterInput {
  user: DomainUser;
  clusterId: string;
  targetClusterId?: string;
}

export async function deleteOpinionCluster({
  user,
  clusterId,
  targetClusterId,
}: DeleteClusterInput): Promise<void> {
  await withTransaction(async () => {
    // Serializes everything that adds or removes this user's clusters and
    // responses, so nothing lands in the cluster while it is being emptied.
    await lockUser(user.id);
    const cluster = await loadOwnCluster(clusterId, user.id);
    if ((await countClustersByUser(user.id)) <= 1) {
      throw conflict('לא ניתן למחוק את המקבץ היחיד שלך. יש ליצור קודם מקבץ אחר');
    }

    let movedResponses = 0;
    if (cluster._count.responses > 0) {
      if (!targetClusterId) throw invalid('יש לבחור מקבץ שאליו יועברו התגובות');
      if (targetClusterId === clusterId) throw invalid('יש לבחור מקבץ אחר מזה שנמחק');
      await assertOwnTargetCluster(targetClusterId, user.id);
      movedResponses = await reassignResponsesBetweenClusters(clusterId, targetClusterId);
    }

    await deleteCluster(clusterId);
    await createAuditLog({
      action: 'OPINION_CLUSTER_DELETED',
      entityType: 'OpinionCluster',
      entityId: clusterId,
      userId: user.id,
      ...(movedResponses > 0 ? { metadata: { movedResponses, targetClusterId } } : {}),
    });
  });
}
