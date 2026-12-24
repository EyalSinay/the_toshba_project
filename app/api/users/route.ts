import { listUsers } from '@/db/user-repository';
import { apiSuccess } from '@/lib/api-error';
import { parseQueryParam, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { searchParam, userStatusSchema } from '@/lib/request-schemas';

export const GET = route(async ({ request }) => {
  await requireAuth();
  const url = request.nextUrl;
  return apiSuccess(
    await listUsers({
      search: searchParam(url),
      status: parseQueryParam(url, 'status', userStatusSchema),
    }),
  );
});
