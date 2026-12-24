import { retractRevision } from '@/application/revision/retract-revision';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ id: string }>(async ({ params }) => {
  await retractRevision({ user: await requireAuth(), revisionId: params.id });
  return apiSuccess({ retracted: true });
});
