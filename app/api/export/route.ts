import { z } from 'zod';
import { exportChanges } from '@/application/export/export-changes';
import { badRequest } from '@/domain/errors';
import { apiSuccess } from '@/lib/api-error';
import { parseQueryParam, route } from '@/lib/api-handler';
import { getCurrentUser } from '@/lib/auth-utils';
import { decodeExportCursor, encodeExportCursor } from '@/lib/export-cursor';
import { siteUrl } from '@/lib/site-url';

const timeSchema = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

export const GET = route(async ({ request }) => {
  const url = request.nextUrl;
  if (!parseQueryParam(url, 'format', z.enum(['markdown']))) {
    throw badRequest('יש לציין format=markdown');
  }
  const cursor = url.searchParams.get('cursor');
  // The cursor holds the time range of the first page.
  const range = cursor
    ? decodeExportCursor(cursor)
    : {
        since: parseQueryParam(url, 'since', timeSchema) ?? null,
        until: parseQueryParam(url, 'until', timeSchema) ?? null,
        after: null,
      };

  const viewer = await getCurrentUser();
  const result = await exportChanges({
    ...range,
    viewerId: viewer?.id ?? null,
    siteUrl: siteUrl(request),
  });
  const response = apiSuccess({
    ...result,
    nextCursor: result.nextCursor && encodeExportCursor(result.nextCursor),
  });
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
});
