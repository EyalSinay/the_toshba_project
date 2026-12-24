import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findMinorChangeRequestById } from '@/db/minor-change-repository';
import { findRevisionById } from '@/db/revision-repository';
import { canApproveMinorChange } from '@/domain/permissions/rules';
import { textVersion } from '@/domain/revision/text-version';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { getImageStatusMap } from '@/lib/image-status-map';
import { requireAdminViewer } from '@/lib/page-guards';
import { revisionPath } from '@/lib/revision-paths';
import { Page } from '@/ui/components/page';
import { ReviewActions } from '@/ui/components/review-actions';
import { RevisionComparison } from '@/ui/components/revision-comparison';
import { StatusBadge } from '@/ui/components/status-badge';

export const metadata: Metadata = { title: 'בקשה לשינוי מינורי' };

export default async function AdminMinorChangePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const viewer = await requireAdminViewer(canApproveMinorChange);
  const request = await findMinorChangeRequestById((await params).id);
  const revision = request && (await findRevisionById(request.revisionId));
  if (!revision) notFound();

  const proposed = {
    title: request.title ?? revision.title,
    content: request.content ?? revision.content,
  };
  const [currentImages, proposedImages] = await Promise.all([
    getImageStatusMap(revision.content),
    getImageStatusMap(proposed.content),
  ]);
  const isOwner = viewer.id === revision.createdByUserId;

  return (
    <Page
      width="wide"
      title={`שינוי מינורי: ${revision.title}`}
      subtitle={
        <>
          <p>
            {request.requestedBy.name} · {formatHebrewDate(request.createdAt)}
          </p>
          <Link href={revisionPath(revision)} className="link">
            לגרסה
          </Link>
        </>
      }
      actions={
        request.status === 'Pending' ? (
          <ReviewActions
            itemUrl={`/api/revisions/${revision.id}/minor-change/${request.id}`}
            itemLabel="השינוי המינורי"
            version={textVersion(request, revision)}
            approvalNote="השינויים יוחלו על הגרסה, וההסכמות יישמרו."
          />
        ) : (
          <StatusBadge type="requestStatus" value={request.status} />
        )
      }
    >
      {request.message && <p className="card mb-6 p-4 text-sm">{request.message}</p>}
      {request.status === 'Pending' ? (
        <RevisionComparison
          current={{ ...revision, isOwner, imageStatuses: currentImages }}
          proposed={{ ...proposed, isOwner, imageStatuses: proposedImages }}
          proposedLabel="אחרי השינוי"
        />
      ) : (
        // The revision has moved on, so comparing with it now would mislead.
        <p className="text-gray-600">הבקשה כבר טופלה.</p>
      )}
    </Page>
  );
}
