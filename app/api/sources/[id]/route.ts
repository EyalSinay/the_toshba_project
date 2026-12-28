import { notFound } from '@/domain/errors';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { getSourceCatalog } from '@/lib/sources-cache';

export const GET = route<{ id: string }>(async ({ params }) => {
  const source = (await getSourceCatalog()).byId.get(params.id);
  if (!source) throw notFound('המקור לא נמצא');
  return apiSuccess(source);
});
