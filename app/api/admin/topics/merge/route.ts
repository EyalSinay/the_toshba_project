import { mergeTopics } from '@/application/topic/merge-topics';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { mergeSchema } from '@/lib/request-schemas';

export const POST = route(async ({ request }) => {
  const actingUser = await requireAuth();
  const { victimId, winnerId } = await parseBody(request, mergeSchema);
  return apiSuccess(await mergeTopics({ actingUser, victimId, winnerId }));
});
