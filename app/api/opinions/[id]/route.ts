import { z } from 'zod';
import { loadVisibleResponse } from '@/application/opinion/_load';
import { deleteOpinionResponse } from '@/application/opinion/delete-response';
import { updateOpinionResponse } from '@/application/opinion/update-response';
import { documentSchema } from '@/domain/content/document';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { getCurrentUser, requireAuth } from '@/lib/auth-utils';
import { idSchema } from '@/lib/request-schemas';

const updateSchema = z
  .object({
    content: documentSchema.optional(),
    clusterId: idSchema.optional(),
    published: z.boolean().optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'לא נשלח שינוי לשמירה',
  });

export const GET = route<{ id: string }>(async ({ params }) => {
  const viewer = await getCurrentUser();
  return apiSuccess(await loadVisibleResponse(params.id, viewer?.id ?? null));
});

export const PATCH = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const changes = await parseBody(request, updateSchema);
  return apiSuccess(await updateOpinionResponse({ user, responseId: params.id, ...changes }));
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  await deleteOpinionResponse({ user: await requireAuth(), responseId: params.id });
  return apiSuccess({ deleted: true });
});
