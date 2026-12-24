import type { Metadata } from 'next';
import Link from 'next/link';
import { listPendingRevisions } from '@/db/revision-repository';
import { canApproveRevision } from '@/domain/permissions/rules';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requireAdminViewer } from '@/lib/page-guards';
import { revisionPath } from '@/lib/revision-paths';
import { EmptyState, Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'גרסאות ממתינות' };

export default async function AdminRevisionsPage() {
  await requireAdminViewer(canApproveRevision);
  const revisions = await listPendingRevisions({ limit: 200 });

  return (
    <Page title="גרסאות ממתינות" subtitle="אישור ודחייה נעשים בדף הגרסה">
      {revisions.length === 0 ? (
        <EmptyState>אין גרסאות ממתינות.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>כותרת</th>
                <th>מאת</th>
                <th>מאמר</th>
                <th>תאריך</th>
              </tr>
            </thead>
            <tbody>
              {revisions.map((revision) => (
                <tr key={revision.id}>
                  <td>
                    <Link href={revisionPath(revision)} className="link font-medium">
                      {revision.title}
                    </Link>
                  </td>
                  <td>{revision.createdBy.name}</td>
                  <td>{revision.article?.title ?? 'מאמר חדש'}</td>
                  <td className="whitespace-nowrap">{formatHebrewDate(revision.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
