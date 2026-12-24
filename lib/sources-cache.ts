import { listDistinctBooks, listSources } from '@/db/source-repository';
import { createMemoryCache } from './memory-cache';

// Kept in memory rather than in Next's data cache: the serialized sources table
// is about 10MB, above that cache's 2MB limit per entry.
const sources = createMemoryCache(listSources);
const books = createMemoryCache(listDistinctBooks);
const sourcePaths = createMemoryCache(
  async () => new Set((await sources.get()).map((source) => source.path)),
);

export const getCachedSources = sources.get;
export const getCachedBooks = books.get;

export async function isKnownSourcePath(path: string): Promise<boolean> {
  return (await sourcePaths.get()).has(path);
}

/** Books and paths derive from the sources, so everything is cleared together. */
export function invalidateSourcesCache(): void {
  sources.invalidate();
  books.invalidate();
  sourcePaths.invalidate();
}
