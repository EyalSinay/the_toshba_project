'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { api } from '@/ui/lib/api';

export interface NotificationItem {
  id: string;
  entityType: string;
  entityId: string;
  message: string;
  read: boolean;
  createdAt: string;
}

interface NotificationsPage {
  notifications: NotificationItem[];
  unreadCount: number;
  nextCursor: string | null;
}

type NotificationsData = InfiniteData<NotificationsPage, string | null>;

const UNREAD_COUNT_KEY = ['notifications', 'unread-count'];
const LIST_KEY = ['notifications', 'list'];
const POLL_INTERVAL_MS = 10 * 60 * 1000;

export function useUnreadNotificationsCount() {
  return useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: async ({ signal }) => {
      const page = await api<NotificationsPage>('/api/notifications?unread=true&limit=1', {
        signal,
      });
      return page.unreadCount;
    },
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useNotificationsList() {
  return useInfiniteQuery({
    queryKey: LIST_KEY,
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams({ limit: '20' });
      if (pageParam) query.set('cursor', pageParam);
      return api<NotificationsPage>(`/api/notifications?${query}`, { signal });
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

/** Marks one notification as read, or all of them, showing it before the server answers. */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId?: string) =>
      api('/api/notifications/read', { method: 'POST', body: { notificationId } }),
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: LIST_KEY });
      const previous = queryClient.getQueryData<NotificationsData>(LIST_KEY);
      queryClient.setQueryData<NotificationsData>(
        LIST_KEY,
        (data) => data && markRead(data, notificationId),
      );
      return { previous };
    },
    onError: (_error, _notificationId, context) => {
      queryClient.setQueryData(LIST_KEY, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_KEY }),
  });
}

function markRead(data: NotificationsData, notificationId?: string): NotificationsData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      notifications: page.notifications.map((item) =>
        !notificationId || item.id === notificationId ? { ...item, read: true } : item,
      ),
    })),
  };
}
