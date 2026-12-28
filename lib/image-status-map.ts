import { listImageRecords } from '@/db/image-repository';
import { collectImageUsages, type ContentNode } from '@/domain/content/document';
import { imageStatusesOf, type ImageStatusMap } from '@/domain/content/image-status';

export type { ImageStatusMap };

export async function getImageStatusMap(document: ContentNode): Promise<ImageStatusMap> {
  const ids = new Set(collectImageUsages(document).map(({ imageId }) => imageId));
  const records = await listImageRecords([...ids]);
  return imageStatusesOf(document, new Map(records.map((record) => [record.id, record])));
}
