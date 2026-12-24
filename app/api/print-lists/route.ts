import { z } from 'zod';
import { createPrintList } from '@/application/print-list/create-print-list';
import { listPrintListsByUser } from '@/db/print-list-repository';
import { printListSettingsSchema } from '@/domain/print-list/settings';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const GET = route(async () => {
  const user = await requireAuth();
  return apiSuccess(await listPrintListsByUser(user.id));
});

export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const { settings = {} } = await parseBody(
    request,
    z.object({ settings: printListSettingsSchema.optional() }),
  );
  return apiSuccess(await createPrintList({ user, settings }), 201);
});
