import { db } from './prisma';
import { fromJson } from './json';
import { escapeLike } from './like';
import { SNAPSHOT_SELECT, toDbSnapshot, type DbArticleSnapshot } from './snapshot-row';
import type { ContentNode } from '@/domain/content/document';
import { Prisma } from '@/db/generated/prisma/client';

export interface DbArticle {
  id: string;
  title: string;
  slug: string;
  currentRevisionId: string | null;
  snapshotId: string | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
  minBookIndex: number | null;
  minStartSourceIndex: number | null;
  snapshot: DbArticleSnapshot | null;
}

const ARTICLE_SELECT = {
  id: true,
  title: true,
  slug: true,
  currentRevisionId: true,
  snapshotId: true,
  createdByUserId: true,
  createdAt: true,
  updatedAt: true,
  minBookIndex: true,
  minStartSourceIndex: true,
  snapshot: { select: SNAPSHOT_SELECT },
} as const;

type ArticleRow = Prisma.ArticleGetPayload<{ select: typeof ARTICLE_SELECT }>;

function toDbArticle(row: ArticleRow): DbArticle {
  return { ...row, snapshot: row.snapshot && toDbSnapshot(row.snapshot) };
}

export async function createArticle(data: {
  title: string;
  slug: string;
  currentRevisionId: string;
  snapshotId: string;
  createdByUserId: string;
  minBookIndex?: number | null;
  minStartSourceIndex?: number | null;
}): Promise<DbArticle> {
  const { minBookIndex, minStartSourceIndex, ...rest } = data;
  return toDbArticle(
    await db().article.create({
      data: {
        ...rest,
        ...(minBookIndex !== undefined ? { minBookIndex } : {}),
        ...(minStartSourceIndex !== undefined ? { minStartSourceIndex } : {}),
      },
      select: ARTICLE_SELECT,
    }),
  );
}

export async function findArticleBySlug(slug: string): Promise<DbArticle | null> {
  const row = await db().article.findUnique({ where: { slug }, select: ARTICLE_SELECT });
  return row && toDbArticle(row);
}

export async function findArticleById(id: string): Promise<DbArticle | null> {
  const row = await db().article.findUnique({ where: { id }, select: ARTICLE_SELECT });
  return row && toDbArticle(row);
}

export async function listArticles(opts: {
  cursor?: string;
  limit?: number;
  search?: string;
}): Promise<DbArticle[]> {
  const limit = opts.limit ?? 50;
  const rows = await db().article.findMany({
    select: ARTICLE_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    ...(opts.search
      ? { where: { title: { contains: escapeLike(opts.search), mode: 'insensitive' } } }
      : {}),
  });
  return rows.map(toDbArticle);
}

export async function listSlugsStartingWith(prefix: string): Promise<string[]> {
  const rows = await db().article.findMany({
    where: { slug: { startsWith: prefix } },
    select: { slug: true },
  });
  return rows.map((row) => row.slug);
}

export interface DbPrintableArticle {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  currentRevision: { content: ContentNode; createdByUserId: string } | null;
}

export async function listPrintableArticles(ids: string[]): Promise<DbPrintableArticle[]> {
  const rows = await db().article.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      currentRevision: { select: { content: true, createdByUserId: true } },
    },
  });
  return rows.map(({ currentRevision, ...article }) => ({
    ...article,
    currentRevision: currentRevision && {
      ...currentRevision,
      content: fromJson<ContentNode>(currentRevision.content),
    },
  }));
}

// ─── /articles table view (heavy filter/sort/search) ─────────────────────

export type ArticleSortColumn = 'title' | 'sources' | 'topics' | 'sages' | 'updatedAt';
export type SortDir = 'asc' | 'desc';

export interface ListArticlesForTableOpts {
  offset?: number;
  limit?: number;
  search?: string;
  searchInContent?: boolean;
  sort?: ArticleSortColumn;
  dir?: SortDir;
  books?: string[];
  topicIds?: string[];
  sageIds?: string[];
  // Filter by specific sources — each {bookIndex, sourceIndex} matches
  // any snapshot range that CONTAINS the given source (i.e. range.bookIndex
  // == bookIndex AND range.startSourceIndex <= sourceIndex <= range.endSourceIndex).
  // An empty list matches nothing; omit it to not filter by source.
  sourceRefs?: Array<{ bookIndex: number; sourceIndex: number }>;
}

// jsonb_array_length raises on a non-array, which would fail the whole list.
function entryCount(column: 'topicsSnapshot' | 'sagesSnapshot'): Prisma.Sql {
  const field = Prisma.raw(`s."${column}"`);
  return Prisma.sql`CASE WHEN jsonb_typeof(${field}) = 'array' THEN jsonb_array_length(${field}) END`;
}

function buildOrderBy(sort: ArticleSortColumn, dir: SortDir): Prisma.Sql {
  const dirSql = dir === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  // NULLS go to the end regardless of direction so a missing value never
  // floats to the top of the list.
  switch (sort) {
    case 'title':
      return Prisma.sql`a."title" ${dirSql}, a."id" ASC`;
    case 'sources':
      // Composite (minBookIndex, minStartSourceIndex). Both columns follow
      // the requested direction; either NULL pushes the row to the end.
      return Prisma.sql`a."minBookIndex" ${dirSql} NULLS LAST, a."minStartSourceIndex" ${dirSql} NULLS LAST, a."id" ASC`;
    case 'topics':
      return Prisma.sql`${entryCount('topicsSnapshot')} ${dirSql} NULLS LAST, a."id" ASC`;
    case 'sages':
      return Prisma.sql`${entryCount('sagesSnapshot')} ${dirSql} NULLS LAST, a."id" ASC`;
    case 'updatedAt':
      return Prisma.sql`a."updatedAt" ${dirSql}, a."id" ASC`;
  }
}

/**
 * The articles table page does a two-step fetch: a heavy raw query for
 * filtering/sorting/paging produces an ordered list of ids; a second typed
 * query loads the full snapshot payload. Keeps the dynamic SQL focused on
 * id selection while the row shape stays identical to the rest of the
 * repository.
 */
export async function listArticlesForTable(
  opts: ListArticlesForTableOpts,
): Promise<{ items: DbArticle[]; total: number }> {
  const limit = opts.limit ?? 20;
  const offset = opts.offset ?? 0;
  const sort = opts.sort ?? 'updatedAt';
  const dir =
    opts.dir ?? (sort === 'updatedAt' || sort === 'topics' || sort === 'sages' ? 'desc' : 'asc');

  const conds: Prisma.Sql[] = [];

  if (opts.search && opts.search.trim().length > 0) {
    const term = opts.search.trim();
    const pat = `%${escapeLike(term)}%`;
    // The content is searched as JSON text, where a quotation mark is escaped.
    const contentPat = `%${escapeLike(JSON.stringify(term).slice(1, -1))}%`;
    conds.push(
      opts.searchInContent
        ? Prisma.sql`(a."title" ILIKE ${pat} OR r."content"::text ILIKE ${contentPat})`
        : Prisma.sql`a."title" ILIKE ${pat}`,
    );
  }

  if (opts.books && opts.books.length > 0) {
    // sourcesSnapshot @> '[{"book":"X"}]'::jsonb — uses the GIN index.
    const fragments = opts.books.map(
      (book) => Prisma.sql`s."sourcesSnapshot" @> ${JSON.stringify([{ book }])}::jsonb`,
    );
    conds.push(Prisma.sql`(${Prisma.join(fragments, ' OR ')})`);
  }

  if (opts.topicIds && opts.topicIds.length > 0) {
    const fragments = opts.topicIds.map(
      (id) => Prisma.sql`s."topicsSnapshot" @> ${JSON.stringify([{ id }])}::jsonb`,
    );
    conds.push(Prisma.sql`(${Prisma.join(fragments, ' OR ')})`);
  }

  if (opts.sageIds && opts.sageIds.length > 0) {
    const fragments = opts.sageIds.map(
      (id) => Prisma.sql`s."sagesSnapshot" @> ${JSON.stringify([{ id }])}::jsonb`,
    );
    conds.push(Prisma.sql`(${Prisma.join(fragments, ' OR ')})`);
  }

  if (opts.sourceRefs?.length === 0) {
    conds.push(Prisma.sql`FALSE`);
  } else if (opts.sourceRefs) {
    // Match articles whose sourcesSnapshot contains at least one range that
    // covers the given (bookIndex, sourceIndex). Uses Postgres jsonb_path
    // @? operator (jsonb_path_ops GIN index supports it).
    const fragments = opts.sourceRefs.map(
      (ref) =>
        Prisma.sql`s."sourcesSnapshot" @? ${`$[*] ? (@.bookIndex == ${ref.bookIndex} && @.startSourceIndex <= ${ref.sourceIndex} && @.endSourceIndex >= ${ref.sourceIndex})`}::jsonpath`,
    );
    conds.push(Prisma.sql`(${Prisma.join(fragments, ' OR ')})`);
  }

  const whereClause =
    conds.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conds, ' AND ')}` : Prisma.empty;

  // Content search needs ArticleRevision joined; otherwise skip the join.
  const contentJoin = opts.searchInContent
    ? Prisma.sql`LEFT JOIN "ArticleRevision" r ON a."currentRevisionId" = r."id"`
    : Prisma.empty;

  const orderBy = buildOrderBy(sort, dir);

  const idRowsQuery = db().$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT a."id"
    FROM "Article" a
    LEFT JOIN "ArticleSnapshot" s ON a."snapshotId" = s."id"
    ${contentJoin}
    ${whereClause}
    ORDER BY ${orderBy}
    LIMIT ${limit} OFFSET ${offset}
  `);

  const totalQuery = db().$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count
    FROM "Article" a
    LEFT JOIN "ArticleSnapshot" s ON a."snapshotId" = s."id"
    ${contentJoin}
    ${whereClause}
  `);
  const [idRows, totalRows] = await Promise.all([idRowsQuery, totalQuery]);
  const total = Number(totalRows[0]?.count ?? 0);

  if (idRows.length === 0) return { items: [], total };

  const ids = idRows.map((r) => r.id);
  const rows = await db().article.findMany({
    where: { id: { in: ids } },
    select: ARTICLE_SELECT,
  });
  const byId = new Map(rows.map((r) => [r.id, r] as const));
  const items: DbArticle[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (row) items.push(toDbArticle(row));
  }
  return { items, total };
}

export async function updateArticleCurrentRevision(
  articleId: string,
  revisionId: string,
  snapshotId: string,
  title: string,
  minBookIndex: number | null,
  minStartSourceIndex: number | null,
): Promise<DbArticle> {
  return toDbArticle(
    await db().article.update({
      where: { id: articleId },
      data: {
        currentRevisionId: revisionId,
        snapshotId,
        title,
        minBookIndex,
        minStartSourceIndex,
        // Bumped on every snapshot swap so the /articles list can sort by
        // "last modified" without joining ArticleRevision.
        updatedAt: new Date(),
      },
      select: ARTICLE_SELECT,
    }),
  );
}
