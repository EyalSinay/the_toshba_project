import { z } from 'zod';
import { assertRevisionVisible, loadRevision } from '@/application/revision/_load-revision';
import { deleteDraft } from '@/application/revision/delete-draft';
import { updateRevision } from '@/application/revision/update-revision';
import { documentSchema, snapshotSchema, titleSchema } from '@/domain/content/document';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { getCurrentUser, requireAuth } from '@/lib/auth-utils';

const updateSchema = z.object({
  title: titleSchema,
  content: documentSchema.optional(),
  snapshot: snapshotSchema.default({}),
});

export const GET = route<{ id: string }>(async ({ params }) => {
  const [revision, viewer] = await Promise.all([loadRevision(params.id), getCurrentUser()]);
  assertRevisionVisible(revision, viewer?.id ?? null);
  return apiSuccess(revision);
});

export const PATCH = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const body = await parseBody(request, updateSchema);
  return apiSuccess(await updateRevision({ user, revisionId: params.id, ...body }));
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  await deleteDraft({ user: await requireAuth(), revisionId: params.id });
  return apiSuccess({ deleted: true });
});
