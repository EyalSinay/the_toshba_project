import { canViewResponse } from '@/domain/opinion/rules';
import { hasClusterAccess, type DbOpinionResponse } from '@/db/opinion-repository';
import { toDomainCluster } from './_domain-cluster';

export async function canViewOpinionResponse(
  response: Pick<DbOpinionResponse, 'cluster' | 'userId' | 'published'>,
  viewerId: string | null,
): Promise<boolean> {
  const { userId, published } = response;
  const cluster = toDomainCluster(response.cluster);
  const mayBeShared = published && viewerId !== null && cluster.visibility === 'Shared';
  const hasAccess = mayBeShared && (await hasClusterAccess(cluster.id, viewerId));
  return canViewResponse({ userId, published, cluster }, viewerId, hasAccess);
}
