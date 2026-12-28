import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockUser } from '@/db/locks';
import { createNotifications } from '@/db/notification-repository';
import {
  addClusterAccess,
  listClusterAccessUsers,
  removeClusterAccess,
  type DbClusterAccess,
} from '@/db/opinion-repository';
import { withTransaction } from '@/db/prisma';
import { loadOwnCluster } from './_load';

export async function listClusterAccess(
  user: DomainUser,
  clusterId: string,
): Promise<DbClusterAccess[]> {
  await loadOwnCluster(clusterId, user.id);
  return listClusterAccessUsers(clusterId);
}

/** Replaces the access list and notifies the users who were added. */
export async function syncClusterAccess(
  owner: DomainUser,
  cluster: { id: string; title: string },
  userIds: string[],
): Promise<void> {
  const current = new Set((await listClusterAccessUsers(cluster.id)).map((entry) => entry.userId));
  // The owner always has access, so listing them would add nothing.
  const target = new Set(userIds.filter((id) => id !== owner.id));

  const removed = [...current].filter((id) => !target.has(id));
  const added = [...target].filter((id) => !current.has(id));

  if (removed.length > 0) await removeClusterAccess(cluster.id, removed);
  if (added.length === 0) return;
  await addClusterAccess(cluster.id, added);
  await createNotifications(
    added.map((userId) => ({
      userId,
      type: 'CLUSTER_SHARED',
      entityType: 'OpinionCluster',
      entityId: cluster.id,
      message: `שותף איתך מקבץ תגובות דעה חדש: "${cluster.title}"`,
    })),
  );
}

async function changeClusterAccess(
  user: DomainUser,
  clusterId: string,
  change: (userIds: string[]) => string[],
): Promise<DbClusterAccess[]> {
  assertAllowed(canContribute(user.status));
  return withTransaction(async () => {
    await lockUser(user.id);
    const cluster = await loadOwnCluster(clusterId, user.id);
    const current = await listClusterAccessUsers(clusterId);
    await syncClusterAccess(user, cluster, change(current.map((entry) => entry.userId)));
    await createAuditLog({
      action: 'OPINION_CLUSTER_UPDATED',
      entityType: 'OpinionCluster',
      entityId: clusterId,
      userId: user.id,
      metadata: { accessChanged: true },
    });
    return listClusterAccessUsers(clusterId);
  });
}

export async function grantClusterAccess(user: DomainUser, clusterId: string, userId: string) {
  return changeClusterAccess(user, clusterId, (ids) => [...ids, userId]);
}

export async function revokeClusterAccess(user: DomainUser, clusterId: string, userId: string) {
  return changeClusterAccess(user, clusterId, (ids) => ids.filter((id) => id !== userId));
}
