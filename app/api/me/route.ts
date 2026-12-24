import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const GET = route(async () => {
  const { id, role, status } = await requireAuth();
  return apiSuccess({ id, role, status });
});
