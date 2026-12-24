import { z } from 'zod';
import { changeUserRole } from '@/application/user/change-user-role';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { userRoleSchema } from '@/lib/request-schemas';

export const PUT = route<{ userId: string }>(async ({ request, params }) => {
  const actingUser = await requireAuth();
  const { role } = await parseBody(request, z.object({ role: userRoleSchema }));
  await changeUserRole({ actingUser, targetUserId: params.userId, newRole: role });
  return apiSuccess({ role });
});
