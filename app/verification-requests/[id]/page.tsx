import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getVerificationRequest } from '@/application/verification/get-verification-request';
import { AppError } from '@/domain/errors';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requirePageViewer } from '@/lib/page-guards';
import { Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';
import { VerificationActions } from './verification-actions';

export const metadata: Metadata = { title: 'בקשת אימות' };

export default async function VerificationRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await requirePageViewer(`/verification-requests/${id}`);
  const request = await getVerificationRequest(id, viewer).catch((error: unknown) => {
    if (error instanceof AppError) notFound();
    throw error;
  });

  return (
    <Page
      width="narrow"
      title="בקשת אימות"
      subtitle={`נשלחה בתאריך ${formatHebrewDate(request.createdAt)}`}
      actions={<StatusBadge type="requestStatus" value={request.status} />}
    >
      <dl className="card space-y-4 p-6">
        <div>
          <dt className="text-sm text-gray-600">מבקש</dt>
          <dd>
            <Link href={`/users/${request.requester.id}`} className="link font-medium">
              {request.requester.name}
            </Link>
            <p className="text-sm text-gray-600">{request.requester.email}</p>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-gray-600">מאמת</dt>
          <dd>{request.verifier.name}</dd>
        </div>
        <div>
          <dt className="text-sm text-gray-600">הודעה</dt>
          <dd className="whitespace-pre-wrap">{request.message}</dd>
        </div>
      </dl>
      {request.requestedVerifierId === viewer.id && request.status === 'Pending' && (
        <VerificationActions requestId={id} />
      )}
    </Page>
  );
}
