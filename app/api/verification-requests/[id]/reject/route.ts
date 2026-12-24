import { rejectVerification } from '@/application/verification/reject-verification';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ id: string }>(async ({ params }) => {
  await rejectVerification({ actingUser: await requireAuth(), requestId: params.id });
  return apiSuccess({ rejected: true });
});
