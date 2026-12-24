import { z } from 'zod';
import { notFound } from '@/domain/errors';
import { findNotificationById, markAllAsRead, markAsRead } from '@/db/notification-repository';
import { apiSuccess } from '@/lib/api-error';
import { parseBody, route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { idSchema } from '@/lib/request-schemas';

/** Marks one notification as read, or all of them when no id is given. */
export const POST = route(async ({ request }) => {
  const user = await requireAuth();
  const { notificationId } = await parseBody(
    request,
    z.object({ notificationId: idSchema.optional() }),
  );

  if (notificationId) {
    const notification = await findNotificationById(notificationId);
    if (notification?.userId !== user.id) throw notFound('ההתראה לא נמצאה');
    await markAsRead(notificationId);
  } else {
    await markAllAsRead(user.id);
  }
  return apiSuccess({ success: true });
});
