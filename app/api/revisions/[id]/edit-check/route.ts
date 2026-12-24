import { checkEditFreshness } from '@/application/revision/check-edit-freshness';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const GET = route<{ id: string }>(async ({ params }) =>
  apiSuccess(await checkEditFreshness({ user: await requireAuth(), revisionId: params.id })),
);
