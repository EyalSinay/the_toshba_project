import type { Metadata } from 'next';
import Link from 'next/link';
import { findPendingRequestsByVerifier } from '@/db/verification-repository';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requirePageViewer } from '@/lib/page-guards';
import { EmptyState, Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'בקשות אימות' };

export default async function VerificationRequestsPage() {
  const viewer = await requirePageViewer('/verification-requests');
  const requests = await findPendingRequestsByVerifier(viewer.id);

  return (
    <Page title="בקשות אימות שממתינות לך" width="narrow">
      {requests.length === 0 ? (
        <EmptyState>אין בקשות ממתינות.</EmptyState>
      ) : (
        <ul className="card divide-y divide-gray-200">
          {requests.map((request) => (
            <li key={request.id}>
              <Link
                href={`/verification-requests/${request.id}`}
                className="block px-4 py-4 hover:bg-gray-50"
              >
                <span className="flex justify-between gap-4">
                  <span className="font-medium">{request.requester.name}</span>
                  <span className="text-sm text-gray-600">
                    {formatHebrewDate(request.createdAt)}
                  </span>
                </span>
                <span className="mt-1 line-clamp-1 text-sm text-gray-700">{request.message}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
