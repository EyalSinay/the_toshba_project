export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
}

export function toPaginated<T extends { id: string }>(
  items: T[],
  limit: number,
): PaginatedResult<T> {
  const hasMore = items.length === limit;
  const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].id : null;
  return { items, nextCursor };
}

export function parseLimit(raw: string | null): number {
  const limit = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(limit) || limit < 1) return DEFAULT_PAGE_SIZE;
  return Math.min(limit, MAX_PAGE_SIZE);
}

export function parsePaginationParams(url: URL): { cursor?: string; limit: number } {
  return {
    cursor: url.searchParams.get('cursor') || undefined,
    limit: parseLimit(url.searchParams.get('limit')),
  };
}
