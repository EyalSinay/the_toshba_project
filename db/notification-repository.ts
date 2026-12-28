import { db } from './prisma';

export interface DbNotification {
  id: string;
  userId: string;
  type: string;
  entityType: string;
  entityId: string;
  message: string;
  read: boolean;
  createdAt: Date;
}

const NOTIFICATION_SELECT = {
  id: true,
  userId: true,
  type: true,
  entityType: true,
  entityId: true,
  message: true,
  read: true,
  createdAt: true,
} as const;

interface NotificationInput {
  userId: string;
  type: string;
  entityType: string;
  entityId: string;
  message: string;
}

export async function createNotification(notification: NotificationInput): Promise<void> {
  await createNotifications([notification]);
}

/** Writes all the notifications in one query. */
export async function createNotifications(notifications: NotificationInput[]): Promise<void> {
  await db().notification.createMany({ data: notifications });
}

export async function listNotificationsByUser(
  userId: string,
  opts: { unreadOnly?: boolean; cursor?: string; limit?: number } = {},
): Promise<DbNotification[]> {
  const limit = opts.limit ?? 50;
  return db().notification.findMany({
    where: {
      userId,
      ...(opts.unreadOnly ? { read: false } : {}),
    },
    select: NOTIFICATION_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
}

export async function countUnreadByUser(userId: string): Promise<number> {
  return db().notification.count({
    where: { userId, read: false },
  });
}

export async function markAsRead(notificationId: string): Promise<void> {
  await db().notification.update({
    where: { id: notificationId },
    data: { read: true },
  });
}

export async function markAllAsRead(userId: string): Promise<void> {
  await db().notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
}

export async function findNotificationById(notificationId: string): Promise<DbNotification | null> {
  return db().notification.findUnique({
    where: { id: notificationId },
    select: NOTIFICATION_SELECT,
  });
}
