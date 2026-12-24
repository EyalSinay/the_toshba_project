import type { Metadata } from 'next';
import Link from 'next/link';
import { countPendingImages } from '@/db/image-repository';
import { countPendingMinorChangeRequests } from '@/db/minor-change-repository';
import { countPendingRevisions } from '@/db/revision-repository';
import { countUsers } from '@/db/user-repository';
import { canApproveImage, canApproveRevision } from '@/domain/permissions/rules';
import { requireAdminViewer } from '@/lib/page-guards';
import { ResetCacheButton } from '@/ui/components/admin/reset-cache-button';
import { Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'ניהול' };

export default async function AdminDashboardPage() {
  const viewer = await requireAdminViewer(canApproveImage);
  const [revisions, minorChanges, images, users] = await Promise.all([
    countPendingRevisions(),
    countPendingMinorChangeRequests(),
    countPendingImages(),
    countUsers(),
  ]);

  const cards = [
    { label: 'שינויים מינוריים ממתינים', count: minorChanges, href: '/admin/minor-changes' },
    { label: 'תמונות ממתינות', count: images, href: '/admin/images' },
    { label: 'משתמשים', count: users, href: '/admin/users' },
  ];
  if (canApproveRevision(viewer.role)) {
    cards.unshift({ label: 'גרסאות ממתינות', count: revisions, href: '/admin/revisions' });
  }

  return (
    <Page title="לוח בקרה" actions={viewer.role === 'Admin' && <ResetCacheButton />}>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(({ label, count, href }) => (
          <li key={href}>
            <Link href={href} className="card block p-5 hover:border-blue-300">
              <span className="block text-3xl font-bold text-blue-700">{count}</span>
              <span className="mt-1 block text-sm text-gray-700">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
