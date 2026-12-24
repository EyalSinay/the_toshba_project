import { approveVerification } from '@/application/verification/approve-verification';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ id: string }>(async ({ params }) => {
  await approveVerification({ actingUser: await requireAuth(), requestId: params.id });
  return apiSuccess({ approved: true });
});
