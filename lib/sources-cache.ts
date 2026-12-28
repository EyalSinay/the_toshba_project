import { listDistinctBooks, listSources } from '@/db/source-repository';
import { createSourceCatalog } from '@/domain/source/catalog';
import { createMemoryCache } from './memory-cache';

// Kept in memory rather than in Next's data cache: the serialized sources table
// is about 14MB, above that cache's 2MB limit per entry.
const catalog = createMemoryCache(async () => createSourceCatalog(await listSources()));
const books = createMemoryCache(listDistinctBooks);

export const getSourceCatalog = catalog.get;
export const getCachedBooks = books.get;

/** The books derive from the sources, so both are cleared together. */
export function invalidateSourcesCache(): void {
  catalog.invalidate();
  books.invalidate();
}
