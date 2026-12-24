import { deleteUserImage } from '@/application/image/delete-image';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const DELETE = route<{ id: string; imageId: string }>(async ({ params }) => {
  await deleteUserImage({ user: await requireAuth(), imageId: params.imageId });
  return apiSuccess({ deleted: true });
});
