import { createAgreement } from '@/application/agreement/create-agreement';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { textDecisionSchema } from '@/lib/request-schemas';

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const { version } = await parseBody(request, textDecisionSchema);
  return apiSuccess(
    await createAgreement({ user, userName: user.name, revisionId: params.id, version }),
  );
});
