import type { DomainCluster, DomainOpinionResponse, DomainUser, Result } from '../types';
import { ok, fail } from '../types';

export function canEditResponse(response: DomainOpinionResponse, userId: string): Result {
  if (response.userId !== userId) {
    return fail('רק כותב תגובת הדעה יכול לערוך אותה');
  }
  return ok();
}

export function canDeleteResponse(response: DomainOpinionResponse, userId: string): Result {
  if (response.userId !== userId) {
    return fail('רק כותב תגובת הדעה יכול למחוק אותה');
  }
  return ok();
}

/** Whether the user may see the opinion at all is checked when it is loaded. */
export function canAgreeWithResponse(user: DomainUser, response: DomainOpinionResponse): Result {
  if (user.status !== 'VerifiedUser') {
    return fail('רק משתמשים מאומתים יכולים להסכים לדעה');
  }
  if (response.userId === user.id) {
    return fail('לא ניתן להסכים לדעה שלך');
  }
  return ok();
}

/** `hasAccess`: whether the cluster was shared with the viewer. */
export function canViewCluster(
  cluster: Pick<DomainCluster, 'visibility' | 'ownerUserId'>,
  viewerId: string | null,
  hasAccess: boolean,
): Result {
  if (cluster.visibility === 'Public') return ok();
  if (cluster.ownerUserId === viewerId) return ok();
  if (cluster.visibility === 'Shared' && hasAccess) return ok();
  return fail('אין לך גישה למקבץ הזה');
}

/** An unpublished opinion is seen by its author only, and a published one follows its cluster. */
export function canViewResponse(
  response: Pick<DomainOpinionResponse, 'userId'> & {
    published: boolean;
    cluster: Pick<DomainCluster, 'visibility' | 'ownerUserId'>;
  },
  viewerId: string | null,
  hasAccess: boolean,
): boolean {
  if (!response.published) return response.userId === viewerId;
  return canViewCluster(response.cluster, viewerId, hasAccess).success;
}

export function canEditCluster(cluster: DomainCluster, userId: string): Result {
  if (cluster.ownerUserId !== userId) {
    return fail('רק בעל המקבץ יכול לערוך אותו');
  }
  return ok();
}
