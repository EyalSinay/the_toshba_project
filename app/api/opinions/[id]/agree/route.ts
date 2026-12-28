import { agreeWithResponse } from '@/application/opinion/agree-with-response';
import { withdrawAgreement } from '@/application/opinion/withdraw-agreement';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { textDecisionSchema } from '@/lib/request-schemas';

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const { version } = await parseBody(request, textDecisionSchema);
  await agreeWithResponse({ user, userName: user.name, responseId: params.id, version });
  return apiSuccess({ agreed: true });
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  await withdrawAgreement({ user: await requireAuth(), responseId: params.id });
  return apiSuccess({ agreed: false });
});
