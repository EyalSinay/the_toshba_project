import type { ImageStatus } from '../types';
import { collectImageUsages, type ContentNode } from './document';

export type ImageStatusMap = Record<string, ImageStatus>;

export interface ImageRecord {
  id: string;
  url: string;
  status: ImageStatus;
}

/**
 * Statuses of the images a document shows. The document names both the image
 * and its address, so an address that isn't the one recorded for that image
 * counts as rejected: it would show a file nobody approved.
 */
export function imageStatusesOf(
  document: ContentNode,
  recordById: ReadonlyMap<string, ImageRecord>,
): ImageStatusMap {
  const statuses: ImageStatusMap = {};
  for (const { imageId, src } of collectImageUsages(document)) {
    const record = recordById.get(imageId);
    if (record?.url !== src) statuses[imageId] = 'Rejected';
    else statuses[imageId] ??= record.status;
  }
  return statuses;
}
