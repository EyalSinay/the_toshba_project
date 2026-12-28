import { revokeAccessToken } from '@/application/access-token/revoke-access-token';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const DELETE = route<{ id: string }>(async ({ params }) => {
  const user = await requireAuth();
  await revokeAccessToken(params.id, user.id);
  return apiSuccess({ revoked: true });
});
