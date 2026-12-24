import { rejectImage } from '@/application/image/reject-image';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { rejectionSchema } from '@/lib/request-schemas';

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const actingUser = await requireAuth();
  const { note } = await parseBody(request, rejectionSchema);
  await rejectImage({ actingUser, imageId: params.id, note });
  return apiSuccess({ rejected: true });
});
