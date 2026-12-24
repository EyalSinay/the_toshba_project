import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type ClusterVisibility, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createCluster, type DbOpinionCluster } from '@/db/opinion-repository';
import { withTransaction } from '@/db/prisma';

export interface CreateClusterInput {
  user: DomainUser;
  title: string;
  introduction?: string;
  visibility?: ClusterVisibility;
}

export async function createOpinionCluster({
  user,
  title,
  introduction,
  visibility,
}: CreateClusterInput): Promise<DbOpinionCluster> {
  assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    const cluster = await createCluster({ title, ownerUserId: user.id, introduction, visibility });
    await createAuditLog({
      action: 'OPINION_CLUSTER_CREATED',
      entityType: 'OpinionCluster',
      entityId: cluster.id,
      userId: user.id,
    });
    return cluster;
  });
}
