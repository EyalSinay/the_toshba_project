import { approveMinorChange } from '@/application/minor-change/approve-minor-change';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { textDecisionSchema } from '@/lib/request-schemas';

export const POST = route<{ id: string; requestId: string }>(async ({ request, params }) => {
  const actingUser = await requireAuth();
  const { version } = await parseBody(request, textDecisionSchema);
  await approveMinorChange({ actingUser, requestId: params.requestId, version });
  return apiSuccess({ approved: true });
});
