import { z } from 'zod';
import { setActiveArticlesView } from '@/application/table-views/manage-table-views';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { idSchema } from '@/lib/request-schemas';

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const { tableViewId } = await parseBody(request, z.object({ tableViewId: idSchema.nullable() }));
  await setActiveArticlesView(user.id, tableViewId);
  return apiSuccess({ ok: true });
});
