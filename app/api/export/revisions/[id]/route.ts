import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  exportRevisionDocument,
  exportRevisionMarkdown,
} from '@/application/export/export-revision';
import { badRequest } from '@/domain/errors';
import { parseQueryParam, route } from '@/lib/api-handler';
import { getCurrentUser } from '@/lib/auth-utils';
import { siteUrl } from '@/lib/site-url';

export const GET = route<{ id: string }>(async ({ request, params }) => {
  const format = parseQueryParam(request.nextUrl, 'format', z.enum(['markdown', 'json']));
  if (!format) throw badRequest('יש לציין format=markdown או format=json');

  const viewerId = (await getCurrentUser())?.id ?? null;
  const [body, contentType] =
    format === 'markdown'
      ? [
          await exportRevisionMarkdown(params.id, { viewerId, siteUrl: siteUrl(request) }),
          'text/markdown; charset=utf-8',
        ]
      : [
          JSON.stringify({
            success: true,
            data: await exportRevisionDocument(params.id, viewerId),
          }),
          'application/json',
        ];

  // Of the body itself, so nothing that shows in it can change without it.
  const etag = `"${createHash('sha256').update(body).digest('base64url')}"`;
  const headers = { ETag: etag, 'Cache-Control': 'private, no-cache' };
  if (request.headers.get('If-None-Match') === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, { headers: { ...headers, 'Content-Type': contentType } });
});
