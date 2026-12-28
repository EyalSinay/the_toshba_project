import { approveCliLogin } from '@/application/access-token/approve-cli-login';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { cliLoginSchema, tokenNameSchema } from '@/lib/cli-login-schema';

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const { name, port, state, challenge } = await parseBody(
    request,
    cliLoginSchema.extend({ name: tokenNameSchema }),
  );
  const redirectUrl = await approveCliLogin({
    userId: user.id,
    name,
    port,
    state,
    codeChallenge: challenge,
  });
  return apiSuccess({ redirectUrl });
});
