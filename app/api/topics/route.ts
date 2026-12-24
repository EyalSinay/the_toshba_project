import { findOrCreateTopic } from '@/application/topic/find-or-create-topic';
import { listTopics } from '@/db/topic-repository';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { searchParam, tagTextSchema } from '@/lib/request-schemas';

// Public: topic names appear in every article anonymous visitors can read.
export const GET = route(async ({ request }) =>
  apiSuccess(await listTopics({ search: searchParam(request.nextUrl) })),
);

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const { text } = await parseBody(request, tagTextSchema);
  return apiSuccess(await findOrCreateTopic(user, text), 201);
});
