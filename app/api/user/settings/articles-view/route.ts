import { getArticlesViewBundle } from '@/application/table-views/manage-table-views';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const GET = route(async () => {
  const user = await requireAuth();
  return apiSuccess(await getArticlesViewBundle(user.id));
});
