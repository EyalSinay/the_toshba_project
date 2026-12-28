import type { ContentNode } from '@/domain/content/document';
import type {
  ArticleForExport,
  ClusterForExport,
  OpinionForExport,
  RevisionForExport,
} from '@/domain/export/files';
import { canViewCluster, canViewResponse } from '@/domain/opinion/rules';
import { readPrintListSettings } from '@/domain/print-list/settings';
import { isRevisionVisible } from '@/domain/revision/visibility';
import type { Source } from '@/domain/source/catalog';
import type { Prisma } from './generated/prisma/client';
import { fromJson } from './json';
import { visibleClusters, visibleResponses } from './opinion-visibility';
import { db } from './prisma';
import { SNAPSHOT_SELECT, toDbSnapshot } from './snapshot-row';

// Every function here gets a list of ids and leaves out what the viewer may not
// see. The query leaves it out so that it isn't loaded, and the rule of the
// domain, the same one that guards the pages, has the last word.

const PERSON = { select: { id: true, name: true } } as const;

const REVISION_SELECT = {
  id: true,
  articleId: true,
  title: true,
  content: true,
  status: true,
  createdByUserId: true,
  createdAt: true,
  updatedAt: true,
  createdBy: PERSON,
  snapshot: { select: SNAPSHOT_SELECT },
  _count: { select: { agreements: true } },
} as const;

type RevisionRow = Prisma.ArticleRevisionGetPayload<{ select: typeof REVISION_SELECT }>;

function toRevision({ _count, ...row }: RevisionRow): RevisionForExport {
  return {
    ...row,
    content: fromJson<ContentNode>(row.content),
    snapshot: toDbSnapshot(row.snapshot),
    agreementCount: _count.agreements,
  };
}

export async function listArticlesForExport(ids: string[]): Promise<ArticleForExport[]> {
  const rows = await db().article.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      title: true,
      slug: true,
      createdAt: true,
      updatedAt: true,
      currentRevision: { select: REVISION_SELECT },
    },
  });
  return rows.flatMap(({ currentRevision, ...article }) =>
    currentRevision ? [{ ...article, currentRevision: toRevision(currentRevision) }] : [],
  );
}

export async function listRevisionsForExport(
  ids: string[],
  viewerId: string | null,
): Promise<RevisionForExport[]> {
  const rows = await db().articleRevision.findMany({
    where: {
      id: { in: ids },
      OR: [{ status: { not: 'Draft' } }, ...(viewerId ? [{ createdByUserId: viewerId }] : [])],
    },
    select: REVISION_SELECT,
  });
  return rows.filter((row) => isRevisionVisible(row, viewerId)).map(toRevision);
}

/** Loads with a cluster whether it is shared with the viewer, so that no query is needed later. */
const accessOf = (viewerId: string | null) =>
  ({ where: { userId: viewerId ?? '' }, select: { id: true } }) as const;

export async function listOpinionsForExport(
  ids: string[],
  viewerId: string | null,
): Promise<Array<Omit<OpinionForExport, 'snapshot'>>> {
  const rows = await db().opinionResponse.findMany({
    where: { id: { in: ids }, ...visibleResponses(viewerId) },
    select: {
      id: true,
      articleId: true,
      savedAtRevisionId: true,
      userId: true,
      published: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      user: PERSON,
      cluster: {
        select: {
          id: true,
          title: true,
          visibility: true,
          ownerUserId: true,
          access: accessOf(viewerId),
        },
      },
      _count: { select: { agreements: true } },
    },
  });
  return rows
    .filter((row) => canViewResponse(row, viewerId, row.cluster.access.length > 0))
    .map(({ _count, ...row }) => ({
      ...row,
      content: fromJson<ContentNode>(row.content),
      agreementCount: _count.agreements,
    }));
}

export async function listClustersForExport(
  ids: string[],
  viewerId: string | null,
): Promise<ClusterForExport[]> {
  const rows = await db().opinionCluster.findMany({
    where: { id: { in: ids }, ...visibleClusters(viewerId) },
    select: {
      id: true,
      title: true,
      introduction: true,
      visibility: true,
      ownerUserId: true,
      createdAt: true,
      owner: PERSON,
      access: accessOf(viewerId),
    },
  });
  return rows.filter((row) => canViewCluster(row, viewerId, row.access.length > 0).success);
}

export async function listPrintListsForExport(ids: string[], viewerId: string | null) {
  if (viewerId === null) return [];
  const rows = await db().printList.findMany({
    where: { id: { in: ids }, userId: viewerId },
    select: { id: true, settings: true, createdAt: true },
  });
  return rows.map((row) => ({ ...row, settings: readPrintListSettings(row.settings) }));
}

const TAG_SELECT = { id: true, text: true } as const;

export async function listTopicsByIds(ids: string[]) {
  return db().topic.findMany({ where: { id: { in: ids } }, select: TAG_SELECT });
}

export async function listSagesByIds(ids: string[]) {
  return db().sage.findMany({ where: { id: { in: ids } }, select: TAG_SELECT });
}

export async function listArticleSlugs(ids: string[]) {
  return db().article.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true } });
}

/** Every source of the books, in the order of the text. */
export async function listSourcesOfBooks(books: string[]): Promise<Source[]> {
  return db().source.findMany({
    where: { book: { in: books } },
    select: { id: true, book: true, label: true, path: true, bookIndex: true, sourceIndex: true },
    orderBy: [{ bookIndex: 'asc' }, { sourceIndex: 'asc' }],
  });
}
