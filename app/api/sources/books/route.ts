import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { getCachedBooks } from '@/lib/sources-cache';

export const GET = route(async () => apiSuccess(await getCachedBooks()));
