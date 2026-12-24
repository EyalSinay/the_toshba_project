import { notFound } from '@/domain/errors';
import { db, withTransaction } from './prisma';
import type { DbArticleSnapshot } from './article-repository';
import type { RevisionStatus } from '@/db/generated/prisma/enums';

export interface DbRevision {
  id: string;
  articleId: string | null;
  title: string;
  content: unknown;
  status: RevisionStatus;
  createdByUserId: string;
  snapshotId: string;
  createdAt: Date;
  updatedAt: Date;
  snapshot: DbArticleSnapshot;
  createdBy: { id: string; name: string };
  article: { id: string; title: string; slug: string } | null;
}

const SNAPSHOT_SELECT = {
  id: true,
  sourcesSnapshot: true,
  topicsSnapshot: true,
  sagesSnapshot: true,
  referencesSnapshot: true,
  contentLength: true,
} as const;

const REVISION_SELECT = {
  id: true,
  articleId: true,
  title: true,
  content: true,
  status: true,
  createdByUserId: true,
  snapshotId: true,
  createdAt: true,
  updatedAt: true,
  snapshot: { select: SNAPSHOT_SELECT },
  createdBy: { select: { id: true, name: true } },
  article: { select: { id: true, title: true, slug: true } },
} as const;

export interface SnapshotInput {
  sourcesSnapshot?: unknown;
  topicsSnapshot?: unknown;
  sagesSnapshot?: unknown;
  referencesSnapshot?: unknown;
  contentLength?: number;
}

/** Keeps only the snapshot fields the caller supplied, so the rest stay untouched. */
function toSnapshotData(snapshot: SnapshotInput = {}) {
  const { sourcesSnapshot, topicsSnapshot, sagesSnapshot, referencesSnapshot, contentLength } =
    snapshot;
  return {
    ...(sourcesSnapshot !== undefined ? { sourcesSnapshot: sourcesSnapshot as object } : {}),
    ...(topicsSnapshot !== undefined ? { topicsSnapshot: topicsSnapshot as object } : {}),
    ...(sagesSnapshot !== undefined ? { sagesSnapshot: sagesSnapshot as object } : {}),
    ...(referencesSnapshot !== undefined
      ? { referencesSnapshot: referencesSnapshot as object }
      : {}),
    ...(contentLength !== undefined ? { contentLength } : {}),
  };
}

export async function createRevisionWithSnapshot(data: {
  title: string;
  content?: unknown;
  createdByUserId: string;
  articleId?: string;
  snapshot?: SnapshotInput;
}): Promise<DbRevision> {
  return withTransaction(async () => {
    const snapshot = await db().articleSnapshot.create({ data: toSnapshotData(data.snapshot) });
    return db().articleRevision.create({
      data: {
        title: data.title,
        content: (data.content ?? {}) as object,
        createdByUserId: data.createdByUserId,
        articleId: data.articleId ?? null,
        snapshotId: snapshot.id,
      },
      select: REVISION_SELECT,
    });
  });
}

export async function findRevisionById(id: string): Promise<DbRevision | null> {
  return db().articleRevision.findUnique({ where: { id }, select: REVISION_SELECT });
}

export async function listRevisionsByArticle(articleId: string): Promise<DbRevision[]> {
  return db().articleRevision.findMany({
    where: { articleId },
    select: REVISION_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function listPendingRevisionsByArticle(articleId: string): Promise<DbRevision[]> {
  return db().articleRevision.findMany({
    where: { articleId, status: 'Pending' },
    select: REVISION_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function listRevisionsByUser(
  userId: string,
  opts: { includePending?: boolean; includeObsolete?: boolean } = {},
): Promise<DbRevision[]> {
  const statuses: RevisionStatus[] = ['Draft'];
  if (opts.includePending) statuses.push('Pending');
  if (opts.includeObsolete) statuses.push('Obsolete');

  const statusFilter =
    statuses.length === 1 ? { status: statuses[0] } : { status: { in: statuses } };

  return db().articleRevision.findMany({
    where: { createdByUserId: userId, ...statusFilter },
    select: REVISION_SELECT,
    orderBy: { updatedAt: 'desc' },
  });
}

export async function listPendingRevisions(
  opts: {
    cursor?: string;
    limit?: number;
  } = {},
): Promise<DbRevision[]> {
  const limit = opts.limit ?? 50;
  return db().articleRevision.findMany({
    where: { status: 'Pending' },
    select: REVISION_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
}

export async function updateRevisionContent(
  id: string,
  data: {
    title: string;
    /** Omit to leave the stored content as it is. */
    content?: unknown;
    snapshot: SnapshotInput;
  },
): Promise<DbRevision> {
  return withTransaction(async () => {
    const revision = await db().articleRevision.findUnique({
      where: { id },
      select: { snapshotId: true },
    });
    if (!revision) throw notFound('הגרסה לא נמצאה');

    await db().articleSnapshot.update({
      where: { id: revision.snapshotId },
      data: toSnapshotData(data.snapshot),
    });

    return db().articleRevision.update({
      where: { id },
      data: {
        title: data.title,
        ...(data.content !== undefined ? { content: data.content as object } : {}),
      },
      select: REVISION_SELECT,
    });
  });
}

export async function updateRevisionStatus(
  id: string,
  status: RevisionStatus,
): Promise<DbRevision> {
  return db().articleRevision.update({
    where: { id },
    data: { status },
    select: REVISION_SELECT,
  });
}

export async function linkRevisionToArticle(id: string, articleId: string): Promise<DbRevision> {
  return db().articleRevision.update({
    where: { id },
    data: { articleId },
    select: REVISION_SELECT,
  });
}

export async function deleteRevision(id: string): Promise<void> {
  const { snapshotId } = await db().articleRevision.findUniqueOrThrow({
    where: { id },
    select: { snapshotId: true },
  });
  // The cascade runs from the snapshot to the revision, not the other way.
  await db().articleSnapshot.delete({ where: { id: snapshotId } });
}

export async function findActiveRevisionByArticleAndUser(
  articleId: string,
  userId: string,
): Promise<{ id: string; status: RevisionStatus } | null> {
  return db().articleRevision.findFirst({
    where: {
      articleId,
      createdByUserId: userId,
      status: { in: ['Draft', 'Pending'] },
    },
    select: { id: true, status: true },
  });
}

export async function listDraftRevisionsByArticle(articleId: string): Promise<DbRevision[]> {
  return db().articleRevision.findMany({
    where: { articleId, status: 'Draft' },
    select: REVISION_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export interface RevisionStatusInfo {
  id: string;
  status: RevisionStatus;
  articleId: string | null;
  createdByUserId: string;
  article: { slug: string } | null;
}

export async function findRevisionStatusById(id: string): Promise<RevisionStatusInfo | null> {
  return db().articleRevision.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      articleId: true,
      createdByUserId: true,
      article: { select: { slug: true } },
    },
  });
}

export type RevisionLinkInfo = Pick<DbRevision, 'id' | 'title' | 'updatedAt' | 'article'>;

export async function findRevisionLinksByIds(ids: string[]): Promise<RevisionLinkInfo[]> {
  if (ids.length === 0) return [];
  return db().articleRevision.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      article: { select: { id: true, title: true, slug: true } },
    },
  });
}

export async function countPendingRevisions(): Promise<number> {
  return db().articleRevision.count({ where: { status: 'Pending' } });
}
