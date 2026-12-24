import { z } from 'zod';
import { reportMissingSource } from '@/application/revision/report-missing-source';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

const createSchema = z.object({
  citationNumber: z.number().int().positive(),
  text: z.string().trim().min(1, 'יש להזין טקסט').max(1_000, 'הטקסט ארוך מדי'),
});

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const body = await parseBody(request, createSchema);
  return apiSuccess(await reportMissingSource({ user, revisionId: params.id, ...body }), 201);
});
