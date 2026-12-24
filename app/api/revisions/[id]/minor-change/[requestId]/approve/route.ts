import { approveMinorChange } from '@/application/minor-change/approve-minor-change';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ id: string; requestId: string }>(async ({ params }) => {
  await approveMinorChange({ actingUser: await requireAuth(), requestId: params.requestId });
  return apiSuccess({ approved: true });
});
