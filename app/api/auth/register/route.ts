import { registerUser, registrationSchema } from '@/application/user/register-user';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';

export const POST = route(async ({ request }) => {
  const { id, email, name } = await registerUser(await parseBody(request, registrationSchema));
  return apiSuccess({ id, email, name }, 201);
});
