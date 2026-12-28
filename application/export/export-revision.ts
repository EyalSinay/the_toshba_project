import { listRevisionsForExport } from '@/db/export-item-repository';
import type { ImageStatusMap } from '@/domain/content/image-status';
import { notFound } from '@/domain/errors';
import { withBlockNumbers, type NumberedNode } from '@/domain/export/blocks';
import type { RevisionForExport } from '@/domain/export/files';
import { EXPORT_VERSION } from '@/domain/export/item-type';
import type { RevisionStatus } from '@/domain/types';
import { getImageStatusMap } from '@/lib/image-status-map';
import { buildFiles, NO_ITEMS, type BuildContext } from './_build-files';

async function loadRevision(id: string, viewerId: string | null): Promise<RevisionForExport> {
  const [revision] = await listRevisionsForExport([id], viewerId);
  if (!revision) throw notFound('הגרסה לא נמצאה');
  return revision;
}

export async function exportRevisionMarkdown(id: string, context: BuildContext): Promise<string> {
  const revision = await loadRevision(id, context.viewerId);
  const [file] = await buildFiles({ ...NO_ITEMS, revisions: [revision] }, context);
  return file.markdown;
}

export interface RevisionDocument {
  exportVersion: number;
  id: string;
  title: string;
  status: RevisionStatus;
  updatedAt: Date;
  content: NumberedNode;
  /** The label of each cited range, by its key. */
  citationLabels: Record<string, string>;
  imageStatuses: ImageStatusMap;
}

/** The document itself, for a page that marks places in it. */
export async function exportRevisionDocument(
  id: string,
  viewerId: string | null,
): Promise<RevisionDocument> {
  const { content, snapshot, title, status, updatedAt } = await loadRevision(id, viewerId);
  return {
    exportVersion: EXPORT_VERSION,
    id,
    title,
    status,
    updatedAt,
    content: withBlockNumbers(content),
    citationLabels: Object.fromEntries(
      snapshot.sourcesSnapshot.map((source) => [source.id, source.label]),
    ),
    imageStatuses: await getImageStatusMap(content),
  };
}
