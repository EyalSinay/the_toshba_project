import { z } from 'zod';
import {
  deleteArticlesView,
  updateArticlesView,
} from '@/application/table-views/manage-table-views';
import { articlesViewConfigSchema } from '@/domain/articles-list/view-config';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { viewNameSchema } from '@/lib/request-schemas';

const updateSchema = z
  .object({ name: viewNameSchema.optional(), config: articlesViewConfigSchema.optional() })
  .refine((body) => body.name !== undefined || body.config !== undefined, {
    message: 'לא נשלח שינוי לשמירה',
  });

export const PATCH = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const changes = await parseBody(request, updateSchema);
  return apiSuccess(await updateArticlesView(user.id, params.id, changes));
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  const user = await requireAuth();
  await deleteArticlesView(user.id, params.id);
  return apiSuccess({ ok: true });
});
