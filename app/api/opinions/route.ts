import { z } from 'zod';
import { createOpinionResponse } from '@/application/opinion/create-response';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { idSchema } from '@/lib/request-schemas';

const createSchema = z.object({ articleId: idSchema, clusterId: idSchema.optional() });

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const body = await parseBody(request, createSchema);
  return apiSuccess(await createOpinionResponse({ user, ...body }), 201);
});
