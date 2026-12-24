import { approveRevision } from '@/application/revision/approve-revision';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { textDecisionSchema } from '@/lib/request-schemas';

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const { version } = await parseBody(request, textDecisionSchema);
  await approveRevision({ user, revisionId: params.id, version });
  return apiSuccess({ approved: true });
});
