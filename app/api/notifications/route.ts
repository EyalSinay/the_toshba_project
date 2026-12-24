import { countUnreadByUser, listNotificationsByUser } from '@/db/notification-repository';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { requireAuth } from '@/lib/auth-utils';
import { parsePaginationParams, toPaginated } from '@/lib/pagination';

export const GET = route(async ({ request }) => {
  const user = await requireAuth();
  const { cursor, limit } = parsePaginationParams(request.nextUrl);
  const unreadOnly = request.nextUrl.searchParams.get('unread') === 'true';

  const [rows, unreadCount] = await Promise.all([
    listNotificationsByUser(user.id, { unreadOnly, cursor, limit }),
    countUnreadByUser(user.id),
  ]);
  const { items: notifications, nextCursor } = toPaginated(rows, limit);
  return apiSuccess({ notifications, unreadCount, nextCursor });
});
