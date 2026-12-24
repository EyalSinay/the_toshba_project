import { conflict, forbidden, notFound } from '@/domain/errors';
import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { deleteImage, findImageById } from '@/db/image-repository';
import { lockImage } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { removeStoredImage } from '@/lib/image-storage';

export interface DeleteImageInput {
  user: DomainUser;
  imageId: string;
}

export async function deleteUserImage({ user, imageId }: DeleteImageInput): Promise<void> {
  const url = await withTransaction(async () => {
    await lockImage(imageId);
    const image = await findImageById(imageId);
    if (!image) throw notFound('התמונה לא נמצאה');
    if (image.uploadedByUserId !== user.id) {
      throw forbidden('רק מי שהעלה את התמונה יכול למחוק אותה');
    }
    if (image.status !== 'PendingApproval') {
      throw conflict('ניתן למחוק רק תמונה שממתינה לאישור');
    }

    await deleteImage(imageId);
    await createAuditLog({
      action: 'IMAGE_DELETED',
      entityType: 'Image',
      entityId: imageId,
      userId: user.id,
      metadata: { revisionId: image.revisionId },
    });
    return image.url;
  });
  // Only after the commit, so a rolled-back delete never loses the file.
  await removeStoredImage(url);
}
