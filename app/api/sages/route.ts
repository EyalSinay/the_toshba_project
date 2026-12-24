import { findOrCreateSage } from '@/application/sage/find-or-create-sage';
import { listSages } from '@/db/sage-repository';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { searchParam, tagTextSchema } from '@/lib/request-schemas';

// Public: sage names appear in every article anonymous visitors can read.
export const GET = route(async ({ request }) =>
  apiSuccess(await listSages({ search: searchParam(request.nextUrl) })),
);

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const { text } = await parseBody(request, tagTextSchema);
  return apiSuccess(await findOrCreateSage(user, text), 201);
});
