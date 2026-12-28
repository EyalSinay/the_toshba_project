import { z } from 'zod';
import { redeemLoginCode } from '@/application/access-token/redeem-login-code';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';

const secretSchema = z.string().min(1).max(200);
const bodySchema = z.object({ code: secretSchema, codeVerifier: secretSchema });

/** Called by the program itself, which has no session. The code is what identifies it. */
export const POST = route(async ({ request }) => {
  const { code, codeVerifier } = await parseBody(request, bodySchema);
  const response = apiSuccess(await redeemLoginCode(code, codeVerifier));
  response.headers.set('Cache-Control', 'no-store');
  return response;
});
