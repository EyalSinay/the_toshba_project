import { rejectMinorChange } from '@/application/minor-change/reject-minor-change';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { rejectionSchema } from '@/lib/request-schemas';

export const POST = route<{ id: string; requestId: string }>(async ({ request, params }) => {
  const actingUser = await requireAuth();
  const { note } = await parseBody(request, rejectionSchema);
  await rejectMinorChange({ actingUser, requestId: params.requestId, note });
  return apiSuccess({ rejected: true });
});
