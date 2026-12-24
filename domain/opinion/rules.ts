import type { DomainCluster, DomainOpinionResponse, Result } from '../types';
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

export function canViewCluster(cluster: DomainCluster, userId: string, hasAccess: boolean): Result {
  if (cluster.visibility === 'Public') return ok();
  if (cluster.ownerUserId === userId) return ok();
  if (cluster.visibility === 'Shared' && hasAccess) return ok();
  return fail('אין לך גישה למקבץ הזה');
}

export function canEditCluster(cluster: DomainCluster, userId: string): Result {
  if (cluster.ownerUserId !== userId) {
    return fail('רק בעל המקבץ יכול לערוך אותו');
  }
  return ok();
}
