import type { Metadata } from 'next';
import Link from 'next/link';
import { listPendingRevisions, listRevisionsByUser } from '@/db/revision-repository';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requirePageViewer } from '@/lib/page-guards';
import { revisionPath } from '@/lib/revision-paths';
import { EditRevisionButton } from '@/ui/components/edit-revision-button';
import { EmptyState, Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';

export const metadata: Metadata = { title: 'טיוטות והצעות' };

export default async function DraftsPage() {
  const viewer = await requirePageViewer('/drafts');
  const [own, pending] = await Promise.all([
    listRevisionsByUser(viewer.id, { includePending: true, includeObsolete: true }),
    listPendingRevisions(),
  ]);
  const revisions = [...own, ...pending.filter((r) => r.createdByUserId !== viewer.id)];
  const canEdit = viewer.status === 'VerifiedUser';

  return (
    <Page title="טיוטות והצעות" subtitle="הטיוטות שלך, וכל ההצעות שממתינות להסכמת הקהילה">
      {revisions.length === 0 ? (
        <EmptyState>אין טיוטות או הצעות.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>כותרת</th>
                <th>מאת</th>
                <th>סטטוס</th>
                <th>עדכון</th>
                <th>פעולות</th>
              </tr>
            </thead>
            <tbody>
              {revisions.map((revision) => {
                const isOwn = revision.createdByUserId === viewer.id;
                return (
                  <tr key={revision.id}>
                    <td>
                      <Link href={revisionPath(revision)} className="link font-medium">
                        {revision.title}
                      </Link>
                      {revision.article && (
                        <p className="text-xs text-gray-600">הצעה למאמר {revision.article.title}</p>
                      )}
                    </td>
                    <td>{isOwn ? 'אני' : revision.createdBy.name}</td>
                    <td>
                      <StatusBadge type="requestStatus" value={revision.status} />
                    </td>
                    <td className="whitespace-nowrap">{formatHebrewDate(revision.updatedAt)}</td>
                    <td>
                      {isOwn && canEdit && revision.status !== 'Obsolete' && (
                        <EditRevisionButton
                          revisionId={revision.id}
                          articleSlug={revision.article?.slug ?? null}
                          className="link"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
