import { deleteOpinionCluster } from '@/application/opinion/delete-cluster';
import { getVisibleCluster } from '@/application/opinion/get-cluster';
import { updateOpinionCluster } from '@/application/opinion/update-cluster';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { getCurrentUser, requireAuth } from '@/lib/auth-utils';
import { updateClusterSchema } from '@/lib/request-schemas';

export const GET = route<{ id: string }>(async ({ params }) => {
  const viewer = await getCurrentUser();
  return apiSuccess(await getVisibleCluster(params.id, viewer?.id ?? null));
});

export const PATCH = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const changes = await parseBody(request, updateClusterSchema);
  return apiSuccess(await updateOpinionCluster({ user, clusterId: params.id, ...changes }));
});

export const DELETE = route<{ id: string }>(async ({ request, params }) => {
  await deleteOpinionCluster({
    user: await requireAuth(),
    clusterId: params.id,
    targetClusterId: request.nextUrl.searchParams.get('targetClusterId') || undefined,
  });
  return apiSuccess({ deleted: true });
});
