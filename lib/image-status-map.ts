import { listImageRecords } from '@/db/image-repository';
import { collectImageUsages, type ContentNode } from '@/domain/content/document';
import type { ImageStatus } from '@/domain/types';

export type ImageStatusMap = Record<string, ImageStatus>;

/**
 * Statuses of the images a document shows. The document names both the image
 * and its address, so an address that isn't the one recorded for that image
 * counts as rejected: it would show a file nobody approved.
 */
export async function getImageStatusMap(document: ContentNode): Promise<ImageStatusMap> {
  const usages = collectImageUsages(document);
  const records = await listImageRecords([...new Set(usages.map((usage) => usage.imageId))]);
  const recordById = new Map(records.map((record) => [record.id, record]));

  const statuses: ImageStatusMap = {};
  for (const { imageId, src } of usages) {
    const record = recordById.get(imageId);
    if (record?.url !== src) statuses[imageId] = 'Rejected';
    else statuses[imageId] ??= record.status;
  }
  return statuses;
}
