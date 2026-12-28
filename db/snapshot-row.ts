import type { ReferenceEntry, Snapshot, SourceEntry, TagEntry } from '@/domain/content/snapshot';
import type { Prisma } from './generated/prisma/client';
import { fromJson } from './json';

export interface DbArticleSnapshot extends Snapshot {
  id: string;
  contentLength: number;
}

export const SNAPSHOT_SELECT = {
  id: true,
  sourcesSnapshot: true,
  topicsSnapshot: true,
  sagesSnapshot: true,
  referencesSnapshot: true,
  contentLength: true,
} as const;

type SnapshotRow = Prisma.ArticleSnapshotGetPayload<{ select: typeof SNAPSHOT_SELECT }>;

export function toDbSnapshot(row: SnapshotRow): DbArticleSnapshot {
  return {
    ...row,
    sourcesSnapshot: fromJson<SourceEntry[]>(row.sourcesSnapshot),
    topicsSnapshot: fromJson<TagEntry[]>(row.topicsSnapshot),
    sagesSnapshot: fromJson<TagEntry[]>(row.sagesSnapshot),
    referencesSnapshot: fromJson<ReferenceEntry[]>(row.referencesSnapshot),
  };
}
