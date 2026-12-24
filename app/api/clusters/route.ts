import { createOpinionCluster } from '@/application/opinion/create-cluster';
import { listClustersByUser } from '@/db/opinion-repository';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { createClusterSchema } from '@/lib/request-schemas';

export const GET = route(async () => {
  const user = await requireAuth();
  return apiSuccess(await listClustersByUser(user.id));
});

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const body = await parseBody(request, createClusterSchema);
  return apiSuccess(await createOpinionCluster({ user, ...body }), 201);
});
