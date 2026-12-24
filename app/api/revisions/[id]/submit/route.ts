import { submitRevision } from '@/application/revision/submit-revision';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ id: string }>(async ({ params }) => {
  await submitRevision({ user: await requireAuth(), revisionId: params.id });
  return apiSuccess({ submitted: true });
});
