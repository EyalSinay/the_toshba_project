import { z } from 'zod';
import { loadOwnPrintList } from '@/application/print-list/_load-own-print-list';
import { deletePrintList } from '@/application/print-list/delete-print-list';
import { updatePrintList } from '@/application/print-list/update-print-list';
import { printListSettingsSchema } from '@/domain/print-list/settings';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';

export const GET = route<{ id: string }>(async ({ params }) => {
  const user = await requireAuth();
  return apiSuccess(await loadOwnPrintList(params.id, user.id));
});

export const PATCH = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  const { settings } = await parseBody(request, z.object({ settings: printListSettingsSchema }));
  return apiSuccess(await updatePrintList({ user, printListId: params.id, settings }));
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  await deletePrintList({ user: await requireAuth(), printListId: params.id });
  return apiSuccess({ deleted: true });
});
