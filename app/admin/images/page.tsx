import type { Metadata } from 'next';
import Link from 'next/link';
import { listPendingImages } from '@/db/image-repository';
import { canApproveImage } from '@/domain/permissions/rules';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requireAdminViewer } from '@/lib/page-guards';
import { EmptyState, Page } from '@/ui/components/page';
import { ReviewActions } from '@/ui/components/review-actions';

export const metadata: Metadata = { title: 'תמונות ממתינות' };

export default async function AdminImagesPage() {
  await requireAdminViewer(canApproveImage);
  const images = await listPendingImages();

  return (
    <Page title="תמונות ממתינות לאישור">
      {images.length === 0 ? (
        <EmptyState>אין תמונות ממתינות.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((image) => (
            <li key={image.id} className="card overflow-hidden">
              <Link href={`/admin/images/${image.id}`} className="block bg-gray-100">
                {/* Uploads are served by the app itself, at their original size. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={`תמונה מתוך ${image.revision.title}`}
                  loading="lazy"
                  className="aspect-video w-full object-contain"
                />
              </Link>
              <div className="space-y-3 p-4">
                <div>
                  <p className="font-medium">{image.revision.title}</p>
                  <p className="text-sm text-gray-600">
                    {image.uploadedBy.name} · {formatHebrewDate(image.createdAt)}
                  </p>
                </div>
                <ReviewActions
                  itemUrl={`/api/admin/images/${image.id}`}
                  itemLabel="התמונה"
                  approvalNote="התמונה תוצג לכל מי שרואה את הגרסה."
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
