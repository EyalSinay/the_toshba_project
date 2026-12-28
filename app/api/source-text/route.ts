import { badRequest, notFound } from '@/domain/errors';
import { apiError, apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { fetchSourceText } from '@/lib/sefaria';
import { getSourceCatalog } from '@/lib/sources-cache';

/** Proxies the text of a listed source, and nothing else, from Sefaria. */
export const GET = route(async ({ request }) => {
  const path = request.nextUrl.searchParams.get('path');
  if (!path) throw badRequest('חסר הפרמטר path');
  if (!(await getSourceCatalog()).paths.has(path)) throw notFound('המקור לא נמצא');

  const text = await fetchSourceText(path);
  if (text === null) return apiError('UPSTREAM_ERROR', 'טקסט המקור אינו זמין כרגע', 502);
  return apiSuccess({ text });
});
