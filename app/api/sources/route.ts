import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { createManySources } from '@/db/source-repository';
import { unauthorized } from '@/domain/errors';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { searchParam } from '@/lib/request-schemas';
import { getSourceCatalog, invalidateSourcesCache } from '@/lib/sources-cache';

const sourceSchema = z.object({
  id: z.string().min(1).optional(),
  book: z.string().min(1),
  label: z.string().min(1),
  path: z.string().min(1),
  bookIndex: z.number().int().min(0),
  sourceIndex: z.number().int().min(0),
});
const MAX_RESULTS = 50;
const bodySchema = z.object({ sources: z.array(sourceSchema).min(1) });

/** Compares digests, which have equal length, in constant time. */
function isSameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

function assertLoaderAuthorized(request: Request): void {
  const expected = process.env.SOURCES_ADMIN_SECRET;
  if (!expected) throw new Error('SOURCES_ADMIN_SECRET is not configured');
  const header = request.headers.get('authorization') ?? '';
  const given = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  if (!isSameSecret(given, expected)) throw unauthorized();
}

/** Searches the catalog. Without `search` it returns the first sources. */
export const GET = route(async ({ request }) => {
  const catalog = await getSourceCatalog();
  return apiSuccess(catalog.search(searchParam(request.nextUrl) ?? '', MAX_RESULTS));
});

export const POST = route(async ({ request }) => {
  assertLoaderAuthorized(request);
  const { sources } = await parseBody(request, bodySchema);
  const { count } = await createManySources(sources);
  invalidateSourcesCache();
  return apiSuccess({ inserted: count }, 201);
});
