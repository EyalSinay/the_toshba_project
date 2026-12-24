import { z } from 'zod';
import { createArticlesView } from '@/application/table-views/manage-table-views';
import { articlesViewConfigSchema } from '@/domain/articles-list/view-config';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { viewNameSchema } from '@/lib/request-schemas';

const createSchema = z.object({ name: viewNameSchema, config: articlesViewConfigSchema });

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const body = await parseBody(request, createSchema);
  return apiSuccess(await createArticlesView(user.id, body), 201);
});
