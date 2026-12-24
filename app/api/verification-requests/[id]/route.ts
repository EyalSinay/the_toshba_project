import { cancelVerification } from '@/application/verification/cancel-verification';
import { getVerificationRequest } from '@/application/verification/get-verification-request';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const GET = route<{ id: string }>(async ({ params }) =>
  apiSuccess(await getVerificationRequest(params.id, await requireAuth())),
);

export const DELETE = route<{ id: string }>(async ({ params }) => {
  await cancelVerification({ requestId: params.id, actingUser: await requireAuth() });
  return apiSuccess({ ok: true });
});
