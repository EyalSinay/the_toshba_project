import type { Metadata } from 'next';
import Link from 'next/link';
import { listPendingMinorChangeRequests } from '@/db/minor-change-repository';
import { findRevisionLinksByIds } from '@/db/revision-repository';
import { canApproveMinorChange } from '@/domain/permissions/rules';
import { textVersion } from '@/domain/revision/text-version';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requireAdminViewer } from '@/lib/page-guards';
import { revisionPath } from '@/lib/revision-paths';
import { EmptyState, Page } from '@/ui/components/page';
import { ReviewActions } from '@/ui/components/review-actions';

export const metadata: Metadata = { title: 'שינויים מינוריים' };

export default async function AdminMinorChangesPage() {
  await requireAdminViewer(canApproveMinorChange);
  const requests = await listPendingMinorChangeRequests();
  const revisions = await findRevisionLinksByIds([...new Set(requests.map((r) => r.revisionId))]);
  const revisionById = new Map(revisions.map((revision) => [revision.id, revision]));

  return (
    <Page title="בקשות לשינוי מינורי">
      {requests.length === 0 ? (
        <EmptyState>אין בקשות ממתינות.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {requests.map((request) => {
            const revision = revisionById.get(request.revisionId);
            return (
              <li key={request.id} className="card space-y-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link href={`/admin/minor-changes/${request.id}`} className="link font-medium">
                      {revision?.title}
                    </Link>
                    <p className="text-sm text-gray-600">
                      {request.requestedBy.name} · {formatHebrewDate(request.createdAt)}
                    </p>
                  </div>
                  <ReviewActions
                    itemUrl={`/api/revisions/${request.revisionId}/minor-change/${request.id}`}
                    itemLabel="השינוי המינורי"
                    version={revision && textVersion(request, revision)}
                    approvalNote="השינויים יוחלו על הגרסה, וההסכמות יישמרו."
                  />
                </div>
                {request.message && <p className="text-sm">{request.message}</p>}
                {revision && (
                  <Link href={revisionPath(revision)} className="link text-sm">
                    לגרסה
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
