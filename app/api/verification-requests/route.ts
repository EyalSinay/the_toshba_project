import { z } from 'zod';
import { requestVerification } from '@/application/verification/request-verification';
import { findPendingRequestsByVerifier } from '@/db/verification-repository';
import { noteSchema } from '@/domain/content/document';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { idSchema } from '@/lib/request-schemas';

const createSchema = z.object({
  requestedVerifierId: idSchema,
  message: noteSchema.min(10, 'ההודעה חייבת להכיל לפחות 10 תווים'),
});

export const GET = route(async () => {
  const user = await requireAuth();
  return apiSuccess(await findPendingRequestsByVerifier(user.id));
});

export const POST = route(async ({ request }) => {
  const requestingUser = await requireAuth();
  const body = await parseBody(request, createSchema);
  return apiSuccess(await requestVerification({ requestingUser, ...body }), 201);
});
