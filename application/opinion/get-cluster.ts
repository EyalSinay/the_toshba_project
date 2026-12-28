import { notFound } from '@/domain/errors';
import { canViewCluster } from '@/domain/opinion/rules';
import { findClusterById, hasClusterAccess, type DbOpinionCluster } from '@/db/opinion-repository';
import { toDomainCluster } from './_domain-cluster';

/** A cluster the viewer may not see is reported as missing. */
export async function getVisibleCluster(
  id: string,
  viewerId: string | null,
): Promise<DbOpinionCluster> {
  const cluster = await findClusterById(id);
  if (!cluster) throw notFound('המקבץ לא נמצא');
  const hasAccess =
    viewerId !== null && cluster.visibility === 'Shared' && (await hasClusterAccess(id, viewerId));
  if (!canViewCluster(toDomainCluster(cluster), viewerId, hasAccess).success) {
    throw notFound('המקבץ לא נמצא');
  }
  return cluster;
}
