import { listPendingMinorChangeRequests } from '@/db/minor-change-repository';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireRole } from '@/lib/auth-utils';

export const GET = route(async () => {
  await requireRole('Admin', 'Senior', 'Moderator');
  return apiSuccess(await listPendingMinorChangeRequests());
});
