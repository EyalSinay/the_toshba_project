import type { Metadata } from 'next';
import Link from 'next/link';
import { listAllMissingSources } from '@/db/missing-source-repository';
import { canApproveImage } from '@/domain/permissions/rules';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requireAdminViewer } from '@/lib/page-guards';
import { revisionPath } from '@/lib/revision-paths';
import { EmptyState, Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'מקורות חסרים' };

export default async function AdminMissingSourcesPage() {
  await requireAdminViewer(canApproveImage);
  const items = await listAllMissingSources();

  return (
    <Page title="מקורות חסרים" subtitle="מקורות שכותבים ציינו כי הם אינם ברשימת המקורות">
      {items.length === 0 ? (
        <EmptyState>לא דווח על מקורות חסרים.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>תיאור</th>
                <th>גרסה</th>
                <th>משתמש</th>
                <th>תאריך</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.text}</td>
                  <td>
                    <Link href={revisionPath(item.revision)} className="link">
                      {item.revision.title} [{item.citationNumber}]
                    </Link>
                  </td>
                  <td>
                    <Link href={`/users/${item.createdBy.id}`} className="link">
                      {item.createdBy.name}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">{formatHebrewDate(item.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
