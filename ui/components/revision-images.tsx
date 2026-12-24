import { listImagesByRevision } from '@/db/image-repository';
import { ActionButton } from './action-button';
import { StatusBadge } from './status-badge';

interface RevisionImagesProps {
  revisionId: string;
  viewerId: string;
}

/** The author's view of the images uploaded to a revision and their review status. */
export async function RevisionImages({ revisionId, viewerId }: RevisionImagesProps) {
  const images = await listImagesByRevision(revisionId);
  if (images.length === 0) return null;

  return (
    <section className="mt-6 space-y-3">
      <h2 className="text-lg font-semibold">תמונות</h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {images.map((image) => {
          const isPending = image.status === 'PendingApproval';
          return (
            <li key={image.id} className="card overflow-hidden">
              {/* Images under review shouldn't be kept in the optimizer's cache. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt=""
                loading="lazy"
                className="aspect-video w-full bg-gray-100 object-contain"
              />
              <div className="flex flex-wrap items-center gap-2 p-2">
                <StatusBadge type="imageStatus" value={image.status} />
                {isPending && image.uploadedByUserId === viewerId && (
                  <ActionButton
                    label="מחק"
                    className="btn btn-danger-soft btn-sm"
                    request={{
                      url: `/api/revisions/${revisionId}/images/${image.id}`,
                      method: 'DELETE',
                    }}
                    confirm={{
                      title: 'מחיקת תמונה',
                      message: 'למחוק את התמונה? היא תיעלם גם מגוף הטקסט.',
                      variant: 'danger',
                    }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {images.some((image) => image.status === 'PendingApproval') && (
        <p className="text-sm text-gray-600">
          תמונות שטרם אושרו אינן גלויות למשתמשים אחרים עד לאישור הניהול.
        </p>
      )}
    </section>
  );
}
