import { createAgreement } from '@/application/agreement/create-agreement';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ id: string }>(async ({ params }) => {
  const user = await requireAuth();
  return apiSuccess(await createAgreement({ user, userName: user.name, revisionId: params.id }));
});
