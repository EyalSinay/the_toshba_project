import { conflict, forbidden, notFound } from '@/domain/errors';
import { canEditCluster } from '@/domain/opinion/rules';
import { assertAllowed, type ClusterVisibility, type DomainCluster } from '@/domain/types';
import { findArticleById } from '@/db/article-repository';
import {
  findClusterById,
  findResponseById,
  type DbOpinionCluster,
  type DbOpinionResponse,
} from '@/db/opinion-repository';
import { canViewOpinionResponse } from './can-view-response';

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

/** Loads a cluster its owner is about to change. */
export async function loadOwnCluster(id: string, userId: string): Promise<DbOpinionCluster> {
  const cluster = await findClusterById(id);
  if (!cluster) throw notFound('המקבץ לא נמצא');
  assertAllowed(canEditCluster(toDomainCluster(cluster), userId));
  return cluster;
}

/** A response can only be placed in a cluster its author owns. */
export async function assertOwnTargetCluster(clusterId: string, userId: string): Promise<void> {
  const target = await findClusterById(clusterId);
  if (!target) throw notFound('מקבץ היעד לא נמצא');
  if (target.ownerUserId !== userId) throw forbidden('ניתן לבחור רק מקבץ שלך');
}

/** A response the viewer may not see is reported as missing. */
export async function loadVisibleResponse(
  id: string,
  viewerId: string | null,
): Promise<DbOpinionResponse> {
  const response = await findResponseById(id);
  if (!response || !(await canViewOpinionResponse(response, viewerId))) {
    throw notFound('תגובת הדעה לא נמצאה');
  }
  return response;
}

/** The revision a response is stamped with on every save. */
export async function loadCurrentRevisionId(articleId: string): Promise<string> {
  const article = await findArticleById(articleId);
  if (!article) throw notFound('המאמר לא נמצא');
  if (!article.currentRevisionId) throw conflict('למאמר אין עדיין גרסה מאושרת');
  return article.currentRevisionId;
}
