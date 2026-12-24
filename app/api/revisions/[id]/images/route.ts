import { assertCanUploadImage, uploadImage } from '@/application/image/upload-image';
import { assertRevisionVisible, loadRevision } from '@/application/revision/_load-revision';
import { listImagesByRevision } from '@/db/image-repository';
import { badRequest } from '@/domain/errors';
import { canApproveImage } from '@/domain/permissions/rules';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { getCurrentUser, requireAuth } from '@/lib/auth-utils';
import { MAX_IMAGE_BYTES } from '@/lib/image-storage';

const MULTIPART_OVERHEAD_BYTES = 10_000;

export const GET = route<{ id: string }>(async ({ params }) => {
  const [revision, viewer] = await Promise.all([loadRevision(params.id), getCurrentUser()]);
  assertRevisionVisible(revision, viewer?.id ?? null);
  const images = await listImagesByRevision(params.id);
  // Until an image is approved only its author and the reviewers may see it.
  const seesAll =
    viewer !== null && (viewer.id === revision.createdByUserId || canApproveImage(viewer.role));
  return apiSuccess(seesAll ? images : images.filter((image) => image.status === 'Approved'));
});

export const POST = route<{ id: string }>(async ({ request, params }) => {
  const user = await requireAuth();
  // Before the body is read, so an unauthorized upload costs nothing.
  await assertCanUploadImage(user, params.id);
  const declaredSize = Number(request.headers.get('content-length'));
  if (declaredSize > MAX_IMAGE_BYTES + MULTIPART_OVERHEAD_BYTES) {
    throw badRequest('הקובץ גדול מדי (עד 5MB)');
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) throw badRequest('לא נבחר קובץ');

  const bytes = new Uint8Array(await file.arrayBuffer());
  return apiSuccess(await uploadImage({ user, revisionId: params.id, bytes }), 201);
});
