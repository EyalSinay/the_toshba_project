import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireRole } from '@/lib/auth-utils';
import { invalidateSourcesCache } from '@/lib/sources-cache';

export const POST = route(async () => {
  await requireRole('Admin');
  invalidateSourcesCache();
  return apiSuccess({ reset: true });
});
