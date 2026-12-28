import { createHash } from 'node:crypto';
import { readExportChanges, type ExportChangeRef } from '@/db/export-change-repository';
import {
  listArticlesForExport,
  listClustersForExport,
  listOpinionsForExport,
  listPrintListsForExport,
  listRevisionsForExport,
  listSagesByIds,
  listSourcesOfBooks,
  listTopicsByIds,
} from '@/db/export-item-repository';
import { EXPORT_VERSION, itemKey, type ExportItemType } from '@/domain/export/item-type';
import { buildFiles, unlessEmpty, type BuildContext, type ExportItemFile } from './_build-files';

const PAGE_SIZE = 100;
/**
 * A change gets the time its transaction began, and is seen by others only when
 * it ends. A transaction is limited to 20 seconds, so starting this much earlier
 * finds the changes that were still under way in the previous sync.
 */
const OVERLAP_MS = 60_000;

/** A place in a listing. It also holds the range, which stays the same on every page. */
export interface ExportCursor {
  since: Date | null;
  until: Date;
  after: ExportChangeRef;
}

export interface ExportChangesInput extends BuildContext {
  /** Without it, everything the viewer may see. */
  since: Date | null;
  until: Date | null;
  after: ExportChangeRef | null;
}

export interface ExportChangesResult {
  exportVersion: number;
  datasetId: string;
  until: Date;
  items: ExportItemFile[];
  /** Hashes of the items to remove, since the others' private ids stay private. */
  removed: string[];
  nextCursor: ExportCursor | null;
}

export async function exportChanges(input: ExportChangesInput): Promise<ExportChangesResult> {
  const { since, viewerId } = input;
  const page = await readExportChanges({
    from: since && new Date(since.getTime() - OVERLAP_MS),
    until: input.until,
    after: input.after,
    limit: PAGE_SIZE + 1,
  });
  const changes = page.changes.slice(0, PAGE_SIZE);
  const idsOf = (wanted: ExportItemType) =>
    changes.flatMap(({ type, id }) => (type === wanted ? [id] : []));

  const [articles, revisions, opinions, clusters, topics, sages, printLists, sources] =
    await Promise.all([
      unlessEmpty(idsOf('article'), listArticlesForExport),
      unlessEmpty(idsOf('revision'), (ids) => listRevisionsForExport(ids, viewerId)),
      unlessEmpty(idsOf('opinion'), (ids) => listOpinionsForExport(ids, viewerId)),
      unlessEmpty(idsOf('cluster'), (ids) => listClustersForExport(ids, viewerId)),
      unlessEmpty(idsOf('topic'), listTopicsByIds),
      unlessEmpty(idsOf('sage'), listSagesByIds),
      unlessEmpty(idsOf('print-list'), (ids) => listPrintListsForExport(ids, viewerId)),
      unlessEmpty(idsOf('source-book'), listSourcesOfBooks),
    ]);
  const items = await buildFiles(
    { articles, revisions, opinions, clusters, topics, sages, printLists, sources },
    input,
  );

  const visible = new Set(items.map(itemKey));
  const last = changes.at(-1);
  return {
    exportVersion: EXPORT_VERSION,
    datasetId: page.datasetId,
    until: page.until,
    items,
    // A full download starts from nothing, so there is nothing to remove.
    removed: since
      ? changes
          .map(itemKey)
          .filter((key) => !visible.has(key))
          .map(removalHash)
      : [],
    nextCursor:
      last && page.changes.length > PAGE_SIZE ? { since, until: page.until, after: last } : null,
  };
}

/** How the workspace recognizes an item it has among the removed ones. */
export function removalHash(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}
