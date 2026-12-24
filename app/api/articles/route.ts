import { z } from 'zod';
import { SORT_COLUMNS, SORT_DIRS } from '@/domain/articles-list/view-config';
import { listArticles, listArticlesForTable } from '@/db/article-repository';
import { apiSuccess } from '@/lib/api-error';
import { parseQueryParam, route } from '@/lib/api-handler';
import { parsePaginationParams, toPaginated } from '@/lib/pagination';
import { searchParam } from '@/lib/request-schemas';
import { getCachedSources } from '@/lib/sources-cache';

const TABLE_PARAMS = [
  'sort',
  'dir',
  'books',
  'topicIds',
  'sageIds',
  'sourceIds',
  'searchInContent',
] as const;
const MAX_LIST_ITEMS = 200;

function parseList(url: URL, name: string): string[] | undefined {
  const items = (url.searchParams.get(name) ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, MAX_LIST_ITEMS);
  return items.length > 0 ? items : undefined;
}

/** Unknown ids are dropped: a saved view may still name a deleted source. */
async function resolveSourceRefs(ids: string[] | undefined) {
  if (!ids) return undefined;
  const wanted = new Set(ids);
  const refs = (await getCachedSources())
    .filter((source) => wanted.has(source.id))
    .map(({ bookIndex, sourceIndex }) => ({ bookIndex, sourceIndex }));
  return refs.length > 0 ? refs : undefined;
}

export const GET = route(async ({ request }) => {
  const url = request.nextUrl;
  const { cursor, limit } = parsePaginationParams(url);
  const search = searchParam(url);

  // Autocomplete callers send none of the table parameters and page by id.
  if (!TABLE_PARAMS.some((name) => url.searchParams.get(name))) {
    return apiSuccess(toPaginated(await listArticles({ cursor, limit, search }), limit));
  }

  // The table can be sorted by any column, so its cursor is an offset.
  const offset = Math.max(Number.parseInt(cursor ?? '', 10) || 0, 0);
  const { items, total } = await listArticlesForTable({
    offset,
    limit,
    search,
    searchInContent: ['1', 'true'].includes(url.searchParams.get('searchInContent') ?? ''),
    sort: parseQueryParam(url, 'sort', z.enum(SORT_COLUMNS)),
    dir: parseQueryParam(url, 'dir', z.enum(SORT_DIRS)),
    books: parseList(url, 'books'),
    topicIds: parseList(url, 'topicIds'),
    sageIds: parseList(url, 'sageIds'),
    sourceRefs: await resolveSourceRefs(parseList(url, 'sourceIds')),
  });

  const nextOffset = offset + items.length;
  return apiSuccess({
    items,
    nextCursor: items.length > 0 && nextOffset < total ? String(nextOffset) : null,
    total,
  });
});
