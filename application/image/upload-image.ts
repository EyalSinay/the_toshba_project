import { badRequest, conflict, forbidden } from '@/domain/errors';
import { canContribute } from '@/domain/permissions/rules';
import { isEditableStatus } from '@/domain/revision/editing';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createImage, type DbImage } from '@/db/image-repository';
import { withTransaction } from '@/db/prisma';
import {
  detectImageExtension,
  MAX_IMAGE_BYTES,
  removeStoredImage,
  storeImage,
} from '@/lib/image-storage';
import { assertRevisionVisible, loadRevision } from '@/application/revision/_load-revision';

export interface UploadImageInput {
  user: DomainUser;
  revisionId: string;
  bytes: Uint8Array;
}

/** Everything the upload needs besides the file, so it can run before reading it. */
export async function assertCanUploadImage(user: DomainUser, revisionId: string): Promise<void> {
  assertAllowed(canContribute(user.status));
  const revision = await loadRevision(revisionId);
  assertRevisionVisible(revision, user.id);
  if (revision.createdByUserId !== user.id) {
    throw forbidden('רק יוצר הגרסה יכול להעלות אליה תמונות');
  }
  if (!isEditableStatus(revision.status)) {
    throw conflict('לא ניתן להעלות תמונה לגרסה במצבה הנוכחי');
  }
}

export async function uploadImage({ user, revisionId, bytes }: UploadImageInput): Promise<DbImage> {
  await assertCanUploadImage(user, revisionId);

  if (bytes.byteLength > MAX_IMAGE_BYTES) throw badRequest('הקובץ גדול מדי (עד 5MB)');
  const extension = detectImageExtension(bytes);
  if (!extension) throw badRequest('סוג הקובץ אינו נתמך. ניתן להעלות JPG, PNG, WebP או GIF');

  const url = await storeImage(bytes, extension);
  try {
    return await withTransaction(async () => {
      const image = await createImage({ revisionId, url, uploadedByUserId: user.id });
      await createAuditLog({
        action: 'IMAGE_UPLOADED',
        entityType: 'Image',
        entityId: image.id,
        userId: user.id,
        metadata: { revisionId },
      });
      return image;
    });
  } catch (error) {
    await removeStoredImage(url);
    throw error;
  }
}
