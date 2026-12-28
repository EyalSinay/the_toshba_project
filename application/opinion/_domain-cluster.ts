import type { ClusterVisibility, DomainCluster } from '@/domain/types';

export function toDomainCluster(cluster: {
  id: string;
  ownerUserId: string;
  visibility: string;
}): DomainCluster {
  return {
    id: cluster.id,
    ownerUserId: cluster.ownerUserId,
    visibility: cluster.visibility as ClusterVisibility,
  };
}
