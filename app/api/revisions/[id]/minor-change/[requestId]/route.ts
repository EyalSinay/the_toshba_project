import { deleteMinorChange } from '@/application/minor-change/delete-minor-change';
import { updateMinorChangeContent } from '@/application/minor-change/update-minor-change-content';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { minorChangeSchema } from '@/lib/request-schemas';

type Params = { id: string; requestId: string };

export const PATCH = route<Params>(async ({ request, params }) => {
  const user = await requireAuth();
  const body = await parseBody(request, minorChangeSchema);
  const { id } = await updateMinorChangeContent({ user, requestId: params.requestId, ...body });
  return apiSuccess({ id });
});

export const DELETE = route<Params>(async ({ params }) => {
  await deleteMinorChange({ user: await requireAuth(), requestId: params.requestId });
  return apiSuccess({ deleted: true });
});
