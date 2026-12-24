import { z } from 'zod';
import { createRevision } from '@/application/revision/create-revision';
import { titleSchema } from '@/domain/content/document';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { idSchema } from '@/lib/request-schemas';

const createSchema = z.object({ title: titleSchema.optional(), articleId: idSchema.optional() });

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const body = await parseBody(request, createSchema);
  return apiSuccess(await createRevision({ user, ...body }), 201);
});
