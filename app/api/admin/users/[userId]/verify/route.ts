import { adminVerifyUser } from '@/application/verification/admin-verify-user';
import { revokeVerification } from '@/application/verification/revoke-verification';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ userId: string }>(async ({ params }) => {
  await adminVerifyUser({ actingUser: await requireAuth(), targetUserId: params.userId });
  return apiSuccess({ verified: true });
});

export const DELETE = route<{ userId: string }>(async ({ params }) => {
  await revokeVerification({ actingUser: await requireAuth(), targetUserId: params.userId });
  return apiSuccess({ revoked: true });
});
