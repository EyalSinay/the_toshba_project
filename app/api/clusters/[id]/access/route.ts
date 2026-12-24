import { z } from 'zod';
import { grantClusterAccess, listClusterAccess } from '@/application/opinion/manage-cluster-access';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { idSchema } from '@/lib/request-schemas';

export const GET = route<{ id: string }>(async ({ params }) =>
  apiSuccess(await listClusterAccess(await requireAuth(), params.id)),
);

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const { userId } = await parseBody(request, z.object({ userId: idSchema }));
  return apiSuccess(await grantClusterAccess(user, params.id, userId), 201);
});
