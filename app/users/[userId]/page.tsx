import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { findUserById } from '@/db/user-repository';
import {
  findPendingRequestByRequester,
  findRequestsByRequester,
  findVerificationByUserId,
  type DbVerificationRequest,
} from '@/db/verification-repository';
import { getCurrentUser } from '@/lib/auth-utils';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';

interface UserProfilePageProps {
  params: Promise<{ userId: string }>;
}

const loadUser = cache(findUserById);

export async function generateMetadata({ params }: UserProfilePageProps): Promise<Metadata> {
  const user = await loadUser((await params).userId);
  return { title: user?.name };
}

export default async function UserProfilePage({ params }: UserProfilePageProps) {
  const { userId } = await params;
  const [user, viewer] = await Promise.all([loadUser(userId), getCurrentUser()]);
  if (!user) notFound();

  const isOwnProfile = viewer?.id === userId;
  const isVerified = user.status === 'VerifiedUser';
  const [verification, ownRequests, viewerRequest] = await Promise.all([
    isVerified ? findVerificationByUserId(userId) : null,
    isOwnProfile ? findRequestsByRequester(userId) : [],
    viewer?.status === 'PendingVerification' ? findPendingRequestByRequester(viewer.id) : null,
  ]);
  // After a revocation an old approval no longer says anything.
  const shownRequests = isVerified
    ? ownRequests
    : ownRequests.filter((request) => request.status !== 'Approved');

  return (
    <Page
      width="narrow"
      title={user.name}
      // Emails are for members only.
      subtitle={viewer && user.email}
      actions={
        <>
          <StatusBadge type="userStatus" value={user.status} />
          {user.role !== 'User' && <StatusBadge type="userRole" value={user.role} />}
        </>
      }
    >
      <div className="space-y-6">
        {verification && (
          <p>
            אומת על ידי{' '}
            <Link href={`/users/${verification.verifiedBy.id}`} className="link">
              {verification.verifiedBy.name}
            </Link>{' '}
            בתאריך {formatHebrewDate(verification.createdAt)}
          </p>
        )}

        {isOwnProfile && !isVerified && !viewerRequest && (
          <Link href="/verification/request" className="btn btn-primary">
            בקשת אימות
          </Link>
        )}
        {viewerRequest?.requestedVerifierId === userId && (
          <Link href="/verification/request" className="btn btn-warning">
            צפייה בבקשת האימות ששלחת
          </Link>
        )}

        {isOwnProfile && (
          <p>
            <Link href="/access-tokens" className="link">
              מחשבים מחוברים
            </Link>
          </p>
        )}

        {shownRequests.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-semibold">בקשות האימות שלי</h2>
            <ul className="card divide-y divide-gray-200">
              {shownRequests.map((request) => (
                <li key={request.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span>
                    אל <strong>{request.verifier.name}</strong>
                  </span>
                  <RequestOutcome request={request} verifierId={verification?.verifiedByUserId} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Page>
  );
}

/** A direct verification by an admin also closes the open request to someone else. */
function RequestOutcome({
  request,
  verifierId,
}: {
  request: DbVerificationRequest;
  verifierId?: string;
}) {
  const verifiedByOther =
    request.status === 'Approved' &&
    verifierId !== undefined &&
    verifierId !== request.requestedVerifierId;
  if (verifiedByOther) return <span className="text-sm text-gray-600">אומת על ידי ההנהלה</span>;
  return <StatusBadge type="requestStatus" value={request.status} />;
}
