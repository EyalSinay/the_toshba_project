import { conflict, forbidden, notFound } from '@/domain/errors';
import { canApproveImage } from '@/domain/permissions/rules';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { findImageById, updateImageStatus } from '@/db/image-repository';
import { lockImage } from '@/db/locks';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';

/** Records a moderator's decision on a pending image. */
export async function reviewImage(input: {
  actingUser: DomainUser;
  imageId: string;
  decision: 'Approved' | 'Rejected';
  note?: string;
  message: string;
}): Promise<void> {
  const { actingUser, imageId, decision, note, message } = input;
  if (!canApproveImage(actingUser.role)) throw forbidden();
  const action = decision === 'Approved' ? 'IMAGE_APPROVED' : 'IMAGE_REJECTED';

  await withTransaction(async () => {
    await lockImage(imageId);
    const image = await findImageById(imageId);
    // A draft is private, and that includes its images.
    if (!image || image.revision.status === 'Draft') throw notFound('התמונה לא נמצאה');
    if (image.status !== 'PendingApproval') throw conflict('התמונה כבר טופלה');

    await updateImageStatus(imageId, decision);
    await createAuditLog({
      action,
      entityType: 'Image',
      entityId: imageId,
      userId: actingUser.id,
      metadata: { revisionId: image.revisionId, ...(note ? { note } : {}) },
    });
    await createNotification({
      userId: image.uploadedByUserId,
      type: action,
      // The uploader reads the outcome on the revision; the image page is for reviewers.
      entityType: 'ArticleRevision',
      entityId: image.revisionId,
      message,
    });
  });
}
