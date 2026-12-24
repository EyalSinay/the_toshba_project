import { requestMinorChange } from '@/application/minor-change/request-minor-change';
import { assertRevisionVisible, loadRevision } from '@/application/revision/_load-revision';
import { listMinorChangeRequestsByRevision } from '@/db/minor-change-repository';
import { canApproveMinorChange } from '@/domain/permissions/rules';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { minorChangeSchema } from '@/lib/request-schemas';

export const GET = route<{ id: string }>(async ({ params }) => {
  const user = await requireAuth();
  assertRevisionVisible(await loadRevision(params.id), user.id);
  const requests = await listMinorChangeRequestsByRevision(params.id);
  // Reviewers see every request, everyone else only their own.
  const visible = canApproveMinorChange(user.role)
    ? requests
    : requests.filter((request) => request.requestingUserId === user.id);
  return apiSuccess(visible);
});

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const body = await parseBody(request, minorChangeSchema);
  const { id } = await requestMinorChange({ user, revisionId: params.id, ...body });
  return apiSuccess({ id }, 201);
});
