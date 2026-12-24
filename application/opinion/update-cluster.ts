import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type ClusterVisibility, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockUser } from '@/db/locks';
import { updateCluster, type DbOpinionCluster } from '@/db/opinion-repository';
import { withTransaction } from '@/db/prisma';
import { loadOwnCluster } from './_load';
import { syncClusterAccess } from './manage-cluster-access';

export interface UpdateClusterInput {
  user: DomainUser;
  clusterId: string;
  title?: string;
  introduction?: string | null;
  visibility?: ClusterVisibility;
  /** Replaces the whole access list when given. */
  accessUserIds?: string[];
}

export async function updateOpinionCluster({
  user,
  clusterId,
  accessUserIds,
  ...changes
}: UpdateClusterInput): Promise<DbOpinionCluster> {
  assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    await lockUser(user.id);
    await loadOwnCluster(clusterId, user.id);
    const updated = await updateCluster(clusterId, changes);
    if (accessUserIds) await syncClusterAccess(user, updated, accessUserIds);
    await createAuditLog({
      action: 'OPINION_CLUSTER_UPDATED',
      entityType: 'OpinionCluster',
      entityId: clusterId,
      userId: user.id,
    });
    return updated;
  });
}
