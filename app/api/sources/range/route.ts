import { z } from 'zod';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { getSourceCatalog } from '@/lib/sources-cache';

const indexSchema = z.coerce.number().int().min(0);
const rangeSchema = z.object({
  bookIndex: indexSchema,
  startSourceIndex: indexSchema,
  endSourceIndex: indexSchema,
});

/** The listed sources from one index to another within a book. */
export const GET = route(async ({ request }) => {
  const range = rangeSchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  return apiSuccess((await getSourceCatalog()).inRange(range));
});
