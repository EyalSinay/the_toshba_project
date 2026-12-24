import { listUsers } from '@/db/user-repository';
import { apiSuccess } from '@/lib/api-error';
import { parseQueryParam, route } from '@/lib/api-handler';
import { requireRole } from '@/lib/auth-utils';
import { parsePaginationParams, toPaginated } from '@/lib/pagination';
import { searchParam, userRoleSchema, userStatusSchema } from '@/lib/request-schemas';

export const GET = route(async ({ request }) => {
  await requireRole('Admin');
  const url = request.nextUrl;
  const { cursor, limit } = parsePaginationParams(url);
  const users = await listUsers({
    search: searchParam(url),
    status: parseQueryParam(url, 'status', userStatusSchema),
    role: parseQueryParam(url, 'role', userRoleSchema),
    cursor,
    limit,
  });
  return apiSuccess(toPaginated(users, limit));
});
