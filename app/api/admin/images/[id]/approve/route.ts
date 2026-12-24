import { approveImage } from '@/application/image/approve-image';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const POST = route<{ id: string }>(async ({ params }) => {
  await approveImage({ actingUser: await requireAuth(), imageId: params.id });
  return apiSuccess({ approved: true });
});
