import { listPendingRevisions } from '@/db/revision-repository';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireRole } from '@/lib/auth-utils';
import { parsePaginationParams, toPaginated } from '@/lib/pagination';

export const GET = route(async ({ request }) => {
  await requireRole('Admin', 'Senior');
  const { cursor, limit } = parsePaginationParams(request.nextUrl);
  return apiSuccess(toPaginated(await listPendingRevisions({ cursor, limit }), limit));
});
