import type { Metadata } from 'next';
import Link from 'next/link';
import { findPendingRequestByRequester } from '@/db/verification-repository';
import { requirePageViewer } from '@/lib/page-guards';
import { Page } from '@/ui/components/page';
import { PendingRequestPanel } from './pending-request-panel';
import { VerificationRequestForm } from './verification-request-form';

export const metadata: Metadata = { title: 'בקשת אימות' };

export default async function RequestVerificationPage() {
  const viewer = await requirePageViewer('/verification/request');
  if (viewer.status === 'VerifiedUser') {
    return (
      <Page title="החשבון שלך מאומת" width="narrow">
        <Link href={`/users/${viewer.id}`} className="link">
          לפרופיל שלי
        </Link>
      </Page>
    );
  }

  const pending = await findPendingRequestByRequester(viewer.id);
  return (
    <Page
      title="בקשת אימות"
      subtitle="משתמש מאומת שמכיר אותך מאשר את הבקשה, ואז אפשר לכתוב, להסכים ולהגיב."
      width="narrow"
    >
      {pending ? (
        <PendingRequestPanel
          requestId={pending.id}
          verifierName={pending.verifier.name}
          message={pending.message}
          createdAt={pending.createdAt}
        />
      ) : (
        <VerificationRequestForm />
      )}
    </Page>
  );
}
