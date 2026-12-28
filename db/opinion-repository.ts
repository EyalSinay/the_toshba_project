import type { ContentNode } from '@/domain/content/document';
import type { Prisma } from './generated/prisma/client';
import { fromJson, toJson } from './json';
import { db } from './prisma';

// ─── Types ──────────────────────────────────────────────

export interface DbOpinionCluster {
  id: string;
  title: string;
  introduction: string | null;
  ownerUserId: string;
  visibility: string;
  createdAt: Date;
  owner: { id: string; name: string };
  _count: { responses: number };
}

export interface DbOpinionResponse {
  id: string;
  clusterId: string;
  articleId: string;
  savedAtRevisionId: string;
  userId: string;
  published: boolean;
  content: ContentNode;
  createdAt: Date;
  updatedAt: Date;
  user: { id: string; name: string };
  cluster: { id: string; title: string; visibility: string; ownerUserId: string };
  _count: { agreements: number };
}

export interface DbClusterAccess {
  id: string;
  clusterId: string;
  userId: string;
  user: { id: string; name: string };
}

// ─── Select Objects ─────────────────────────────────────

const CLUSTER_SELECT = {
  id: true,
  title: true,
  introduction: true,
  ownerUserId: true,
  visibility: true,
  createdAt: true,
  owner: { select: { id: true, name: true } },
  _count: { select: { responses: true } },
} as const;

const RESPONSE_SELECT = {
  id: true,
  clusterId: true,
  articleId: true,
  savedAtRevisionId: true,
  userId: true,
  published: true,
  content: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, name: true } },
  cluster: { select: { id: true, title: true, visibility: true, ownerUserId: true } },
  _count: { select: { agreements: true } },
} as const;

type ResponseRow = Prisma.OpinionResponseGetPayload<{ select: typeof RESPONSE_SELECT }>;

function toDbResponse(row: ResponseRow): DbOpinionResponse {
  return { ...row, content: fromJson<ContentNode>(row.content) };
}

const ACCESS_SELECT = {
  id: true,
  clusterId: true,
  userId: true,
  user: { select: { id: true, name: true } },
} as const;

// ─── Cluster Operations ─────────────────────────────────

export async function createCluster(data: {
  title: string;
  ownerUserId: string;
  introduction?: string;
  visibility?: string;
}): Promise<DbOpinionCluster> {
  return db().opinionCluster.create({
    data: {
      title: data.title,
      ownerUserId: data.ownerUserId,
      introduction: data.introduction ?? null,
      visibility: (data.visibility as 'Private' | 'Shared' | 'Public') ?? 'Private',
    },
    select: CLUSTER_SELECT,
  });
}

export async function findClusterById(id: string): Promise<DbOpinionCluster | null> {
  return db().opinionCluster.findUnique({ where: { id }, select: CLUSTER_SELECT });
}

export async function findDefaultClusterForUser(userId: string): Promise<DbOpinionCluster | null> {
  return db().opinionCluster.findFirst({
    where: { ownerUserId: userId },
    orderBy: { createdAt: 'asc' },
    select: CLUSTER_SELECT,
  });
}

export async function listClustersByUser(userId: string): Promise<DbOpinionCluster[]> {
  return db().opinionCluster.findMany({
    where: { ownerUserId: userId },
    orderBy: { createdAt: 'desc' },
    select: CLUSTER_SELECT,
  });
}

export async function updateCluster(
  id: string,
  data: {
    title?: string;
    introduction?: string | null;
    visibility?: string;
  },
): Promise<DbOpinionCluster> {
  return db().opinionCluster.update({
    where: { id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.introduction !== undefined ? { introduction: data.introduction } : {}),
      ...(data.visibility !== undefined
        ? { visibility: data.visibility as 'Private' | 'Shared' | 'Public' }
        : {}),
    },
    select: CLUSTER_SELECT,
  });
}

export async function deleteCluster(id: string): Promise<void> {
  await db().opinionCluster.delete({ where: { id } });
}

// ─── Access Operations ──────────────────────────────────

export async function addClusterAccess(clusterId: string, userIds: string[]): Promise<void> {
  await db().opinionClusterAccess.createMany({
    data: userIds.map((userId) => ({ clusterId, userId })),
  });
}

export async function removeClusterAccess(clusterId: string, userIds: string[]): Promise<void> {
  await db().opinionClusterAccess.deleteMany({
    where: { clusterId, userId: { in: userIds } },
  });
}

export async function listClusterAccessUsers(clusterId: string): Promise<DbClusterAccess[]> {
  return db().opinionClusterAccess.findMany({
    where: { clusterId },
    select: ACCESS_SELECT,
  });
}

export async function hasClusterAccess(clusterId: string, userId: string): Promise<boolean> {
  const access = await db().opinionClusterAccess.findFirst({
    where: { clusterId, userId },
    select: { id: true },
  });
  return access !== null;
}

// ─── Response Operations ────────────────────────────────

export async function createResponse(data: {
  clusterId: string;
  articleId: string;
  savedAtRevisionId: string;
  userId: string;
  content?: ContentNode;
}): Promise<DbOpinionResponse> {
  return toDbResponse(
    await db().opinionResponse.create({
      data: {
        cluster: { connect: { id: data.clusterId } },
        article: { connect: { id: data.articleId } },
        savedAtRevision: { connect: { id: data.savedAtRevisionId } },
        user: { connect: { id: data.userId } },
        content: toJson(data.content ?? {}),
      },
      select: RESPONSE_SELECT,
    }),
  );
}

export async function findResponseById(id: string): Promise<DbOpinionResponse | null> {
  const row = await db().opinionResponse.findUnique({ where: { id }, select: RESPONSE_SELECT });
  return row && toDbResponse(row);
}

export async function updateResponseFields(
  id: string,
  data: {
    content?: ContentNode;
    clusterId?: string;
    savedAtRevisionId?: string;
    published?: boolean;
  },
): Promise<DbOpinionResponse> {
  return toDbResponse(
    await db().opinionResponse.update({
      where: { id },
      data: {
        ...(data.content !== undefined ? { content: toJson(data.content) } : {}),
        ...(data.clusterId !== undefined ? { cluster: { connect: { id: data.clusterId } } } : {}),
        ...(data.savedAtRevisionId !== undefined
          ? { savedAtRevision: { connect: { id: data.savedAtRevisionId } } }
          : {}),
        ...(data.published !== undefined ? { published: data.published } : {}),
      },
      select: RESPONSE_SELECT,
    }),
  );
}

export async function reassignResponsesBetweenClusters(
  fromClusterId: string,
  toClusterId: string,
): Promise<number> {
  const result = await db().opinionResponse.updateMany({
    where: { clusterId: fromClusterId },
    data: { clusterId: toClusterId },
  });
  return result.count;
}

export async function countClustersByUser(userId: string): Promise<number> {
  return db().opinionCluster.count({ where: { ownerUserId: userId } });
}

export async function deleteResponse(id: string): Promise<void> {
  await db().opinionResponse.delete({ where: { id } });
}

export async function listResponsesByArticle(
  articleId: string,
  viewerUserId: string | null,
  opts: { cursor?: string; limit?: number } = {},
): Promise<DbOpinionResponse[]> {
  const limit = opts.limit ?? 50;
  // Cluster visibility filter: Public OR cluster-owner OR (Shared AND access)
  const clusterVisibility = viewerUserId
    ? {
        OR: [
          { cluster: { visibility: 'Public' as const } },
          { cluster: { ownerUserId: viewerUserId } },
          {
            cluster: {
              visibility: 'Shared' as const,
              access: { some: { userId: viewerUserId } },
            },
          },
        ],
      }
    : { cluster: { visibility: 'Public' as const } };

  // Publication filter: published responses are visible per cluster rules;
  // unpublished responses are visible only to their author.
  const publicationFilter = viewerUserId
    ? { OR: [{ published: true }, { userId: viewerUserId }] }
    : { published: true };

  const rows = await db().opinionResponse.findMany({
    where: { articleId, AND: [clusterVisibility, publicationFilter] },
    select: RESPONSE_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
  return rows.map(toDbResponse);
}
