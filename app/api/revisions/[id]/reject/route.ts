import { rejectRevision } from '@/application/revision/reject-revision';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { rejectionSchema } from '@/lib/request-schemas';

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const { note } = await parseBody(request, rejectionSchema);
  await rejectRevision({ user, revisionId: params.id, note });
  return apiSuccess({ rejected: true });
});
