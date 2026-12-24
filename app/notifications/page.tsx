import type { Metadata } from 'next';
import { requirePageViewer } from '@/lib/page-guards';
import { NotificationInbox } from '@/ui/components/notification-inbox';
import { Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'התראות' };

export default async function NotificationsPage() {
  await requirePageViewer('/notifications');
  return (
    <Page title="התראות" width="narrow">
      <NotificationInbox />
    </Page>
  );
}
