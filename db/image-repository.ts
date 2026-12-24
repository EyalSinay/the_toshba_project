import { db } from './prisma';
import type { ImageStatus, RevisionStatus } from '@/db/generated/prisma/enums';

export interface DbImage {
  id: string;
  revisionId: string;
  url: string;
  uploadedByUserId: string;
  status: ImageStatus;
  createdAt: Date;
  uploadedBy: { id: string; name: string };
  revision: { id: string; title: string; status: RevisionStatus };
}

const IMAGE_SELECT = {
  id: true,
  revisionId: true,
  url: true,
  uploadedByUserId: true,
  status: true,
  createdAt: true,
  uploadedBy: { select: { id: true, name: true } },
  revision: { select: { id: true, title: true, status: true } },
} as const;

/** Drafts are private, so their images reach the reviewers once submitted. */
const AWAITING_REVIEW = {
  status: 'PendingApproval',
  revision: { status: { not: 'Draft' } },
} as const;

export async function findImageById(id: string): Promise<DbImage | null> {
  return db().image.findUnique({ where: { id }, select: IMAGE_SELECT });
}

export async function listPendingImages(): Promise<DbImage[]> {
  return db().image.findMany({
    where: AWAITING_REVIEW,
    select: IMAGE_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function updateImageStatus(id: string, status: ImageStatus): Promise<DbImage> {
  return db().image.update({
    where: { id },
    data: { status },
    select: IMAGE_SELECT,
  });
}

export async function countPendingImages(): Promise<number> {
  return db().image.count({ where: AWAITING_REVIEW });
}

export async function createImage(data: {
  revisionId: string;
  url: string;
  uploadedByUserId: string;
}): Promise<DbImage> {
  return db().image.create({
    data: {
      revisionId: data.revisionId,
      url: data.url,
      uploadedByUserId: data.uploadedByUserId,
      status: 'PendingApproval',
    },
    select: IMAGE_SELECT,
  });
}

export async function listImagesByRevision(revisionId: string): Promise<DbImage[]> {
  return db().image.findMany({
    where: { revisionId },
    select: IMAGE_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function deleteImage(id: string): Promise<void> {
  await db().image.delete({ where: { id } });
}

export async function listImageRecords(
  ids: string[],
): Promise<Array<Pick<DbImage, 'id' | 'url' | 'status'>>> {
  if (ids.length === 0) return [];
  return db().image.findMany({
    where: { id: { in: ids } },
    select: { id: true, url: true, status: true },
  });
}
