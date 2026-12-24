import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findImageById } from '@/db/image-repository';
import { canApproveImage } from '@/domain/permissions/rules';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requireAdminViewer } from '@/lib/page-guards';
import { Page } from '@/ui/components/page';
import { ReviewActions } from '@/ui/components/review-actions';
import { StatusBadge } from '@/ui/components/status-badge';

export const metadata: Metadata = { title: 'תמונה' };

export default async function AdminImagePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminViewer(canApproveImage);
  const image = await findImageById((await params).id);
  if (!image || image.revision.status === 'Draft') notFound();

  return (
    <Page
      width="narrow"
      title={`תמונה מתוך ${image.revision.title}`}
      subtitle={`${image.uploadedBy.name} · ${formatHebrewDate(image.createdAt)}`}
      actions={<StatusBadge type="imageStatus" value={image.status} />}
    >
      <div className="card space-y-4 p-4">
        {/* Uploads are served by the app itself, at their original size. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.url}
          alt={`תמונה מתוך ${image.revision.title}`}
          className="mx-auto max-h-[70vh] max-w-full"
        />
        {image.status === 'PendingApproval' && (
          <ReviewActions
            itemUrl={`/api/admin/images/${image.id}`}
            itemLabel="התמונה"
            approvalNote="התמונה תוצג לכל מי שרואה את הגרסה."
          />
        )}
      </div>
    </Page>
  );
}
