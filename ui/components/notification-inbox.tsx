'use client';

import Link from 'next/link';
import { formatHebrewDateTime } from '@/lib/hebrew-dates';
import { getNotificationLink } from '@/lib/notification-links';
import {
  useMarkNotificationsRead,
  useNotificationsList,
  useUnreadNotificationsCount,
  type NotificationItem,
} from '@/ui/hooks/use-notifications';
import { ErrorText } from './error-text';
import { InfiniteScrollTrigger } from './infinite-scroll-trigger';
import { EmptyState } from './page';

export function NotificationInbox() {
  const list = useNotificationsList();
  const { data: unreadCount = 0 } = useUnreadNotificationsCount();
  const markRead = useMarkNotificationsRead();
  const notifications = list.data?.pages.flatMap((page) => page.notifications) ?? [];

  if (list.isPending) return <p className="text-gray-600">טוען…</p>;
  if (list.isError && notifications.length === 0) {
    return <ErrorText>ההתראות לא נטענו</ErrorText>;
  }
  if (notifications.length === 0) return <EmptyState>אין התראות.</EmptyState>;

  return (
    <>
      {unreadCount > 0 && (
        <div className="mb-3 flex items-center justify-between text-sm">
          <p className="text-gray-600">
            {unreadCount === 1 ? 'התראה אחת שלא נקראה' : `${unreadCount} התראות שלא נקראו`}
          </p>
          <button
            type="button"
            className="link"
            onClick={() => markRead.mutate(undefined)}
            disabled={markRead.isPending}
          >
            סימון הכול כנקרא
          </button>
        </div>
      )}
      {markRead.isError && <ErrorText className="mb-3">הסימון נכשל. יש לנסות שוב</ErrorText>}
      <ul className="card divide-y divide-gray-200">
        {notifications.map((notification) => (
          <NotificationRow
            key={notification.id}
            notification={notification}
            onRead={() => markRead.mutate(notification.id)}
          />
        ))}
      </ul>
      <InfiniteScrollTrigger
        onTrigger={list.fetchNextPage}
        hasMore={list.hasNextPage}
        isLoading={list.isFetchingNextPage}
        hasFailed={list.isFetchNextPageError}
      />
    </>
  );
}

interface NotificationRowProps {
  notification: NotificationItem;
  onRead: () => void;
}

function NotificationRow({ notification, onRead }: NotificationRowProps) {
  const { entityType, entityId, message, read, createdAt } = notification;
  const link = getNotificationLink(entityType, entityId);

  return (
    <li className={`flex items-center gap-3 px-4 py-3 ${read ? '' : 'bg-blue-50'}`}>
      <div className="flex-1">
        <p className={read ? 'text-gray-700' : 'font-medium'}>
          {link ? (
            <Link href={link} className="hover:underline" onClick={read ? undefined : onRead}>
              {message}
            </Link>
          ) : (
            message
          )}
        </p>
        <time dateTime={createdAt} className="text-xs text-gray-600">
          {formatHebrewDateTime(createdAt)}
        </time>
      </div>
      {!read && (
        <button type="button" className="link shrink-0 text-sm" onClick={onRead}>
          סימון כנקרא
        </button>
      )}
    </li>
  );
}
