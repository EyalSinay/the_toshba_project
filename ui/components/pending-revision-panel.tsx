import Link from 'next/link';
import { listAgreementsByRevision } from '@/db/agreement-repository';
import { findPendingRequestByRevision } from '@/db/minor-change-repository';
import type { DbRevision } from '@/db/revision-repository';
import { canRequestMinorChange } from '@/domain/minor-change/rules';
import {
  canApproveMinorChange,
  canApproveRevision,
  canContribute,
} from '@/domain/permissions/rules';
import { textVersion } from '@/domain/revision/text-version';
import type { SessionUser } from '@/lib/auth-utils';
import { SYSTEM_CONFIG } from '@/lib/config';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { revisionEditPath } from '@/lib/revision-paths';
import { ActionButton } from './action-button';
import { ReviewActions } from './review-actions';

interface PanelProps {
  revision: DbRevision;
  viewer: SessionUser | null;
}

/** What the community, the author and the reviewers can do with a pending revision. */
export function PendingRevisionPanel({ revision, viewer }: PanelProps) {
  if (revision.status !== 'Pending') return null;

  return (
    <section aria-label="הסכמות ופעולות" className="card mt-6 divide-y divide-gray-200">
      <Agreements revision={revision} viewer={viewer} />
      {viewer && canApproveRevision(viewer.role) && (
        <div className="flex flex-wrap items-center gap-3 p-4">
          <h2 className="text-sm font-medium">החלטת הנהלה</h2>
          <ReviewActions
            itemUrl={`/api/revisions/${revision.id}`}
            itemLabel="הגרסה"
            version={textVersion(revision)}
            approvalNote="הגרסה תהפוך לגרסה הרשמית של המאמר, והצעות ממתינות אחרות למאמר הזה יידחו."
            requireReason={viewer.role === 'Senior'}
          />
        </div>
      )}
      {viewer && <MinorChanges revision={revision} viewer={viewer} />}
    </section>
  );
}

async function Agreements({ revision, viewer }: PanelProps) {
  const agreements = await listAgreementsByRevision(revision.id);
  const isOwner = viewer?.id === revision.createdByUserId;
  const hasAgreed = agreements.some((agreement) => agreement.userId === viewer?.id);
  const mayAgree = viewer && canContribute(viewer.status).success && !isOwner && !hasAgreed;

  return (
    <div className="space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800">
          {agreements.length} מתוך {SYSTEM_CONFIG.AGREEMENT_THRESHOLD} הסכמות
        </p>
        {mayAgree && (
          <ActionButton
            label="הסכמה"
            className="btn btn-success btn-sm"
            request={{
              url: `/api/revisions/${revision.id}/agree`,
              method: 'POST',
              body: { version: textVersion(revision) },
            }}
          />
        )}
        {hasAgreed && <p className="text-sm text-green-800">הסכמת לגרסה הזאת ✓</p>}
        {isOwner && <p className="text-sm text-gray-600">לא ניתן להסכים לגרסה שלך</p>}
      </div>
      {agreements.length > 0 && (
        <details className="text-sm text-gray-700">
          <summary>מי הסכים</summary>
          <ul className="mt-1 list-inside list-disc">
            {agreements.map(({ user }) => (
              <li key={user.id}>{user.name}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

async function MinorChanges({ revision, viewer }: { revision: DbRevision; viewer: SessionUser }) {
  const canRequest = canRequestMinorChange(viewer, revision).success;
  const canReview = canApproveMinorChange(viewer.role);
  if (!canRequest && !canReview) return null;
  const request = await findPendingRequestByRevision(revision.id);

  return (
    <div className="space-y-3 p-4 text-sm">
      {request && (
        <div className="alert alert-warning flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">בקשת שינוי מינורי ממתינה לאישור</p>
            <p className="text-xs">
              {request.requestedBy.name} · {formatHebrewDate(request.createdAt)}
            </p>
            {request.message && <p className="mt-1">{request.message}</p>}
          </div>
          {canReview && (
            <div className="flex flex-wrap items-center gap-3">
              <Link href={`/admin/minor-changes/${request.id}`} className="link">
                צפייה בשינויים
              </Link>
              <ReviewActions
                itemUrl={`/api/revisions/${revision.id}/minor-change/${request.id}`}
                itemLabel="השינוי המינורי"
                version={textVersion(request, revision)}
                approvalNote="השינויים יוחלו על הגרסה, וההסכמות יישמרו."
              />
            </div>
          )}
        </div>
      )}
      {canRequest && (
        <Link href={revisionEditPath(revision, 'mcr')} className="btn btn-warning btn-sm">
          {request ? 'עריכת הבקשה לשינוי מינורי' : 'בקשת שינוי מינורי'}
        </Link>
      )}
    </div>
  );
}
