import { revokeClusterAccess } from '@/application/opinion/manage-cluster-access';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const DELETE = route<{ id: string; userId: string }>(async ({ params }) => {
  await revokeClusterAccess(await requireAuth(), params.id, params.userId);
  return apiSuccess({ removed: true });
});
