import type { SnapshotTag } from '@/ui/hooks/use-editor-state';
import { buildSourceRangeLabel } from '@/lib/source-range-label';

interface TipTapNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
}

function collectInlineIds(content: unknown, nodeType: string, idAttr: string): Set<string> {
  const ids = new Set<string>();
  function walk(node: TipTapNode | unknown) {
    if (!node || typeof node !== 'object') return;
    const n = node as TipTapNode;
    if (n.type === nodeType) {
      const val = n.attrs?.[idAttr];
      if (typeof val === 'string') ids.add(val);
    }
    if (Array.isArray(n.content)) n.content.forEach(walk);
  }
  walk(content);
  return ids;
}

export interface ReferenceSnapshotEntry {
  articleId: string;
  slug: string;
  title: string;
}

/**
 * Source snapshot entry — represents a possibly-multi-source range with
 * word-level focus. The `id` is the deterministic composite key
 *   `<startSourceId>:<startWordIndex>-<endSourceId>:<endWordIndex>`
 * built at insertion time and used by the citation node for [n] numbering
 * and by the sidebar for lookup. All range fields are denormalized so the
 * /articles list can sort by (bookIndex, startSourceIndex) and filter by
 * containment ("source X is covered by this range") without joining.
 */
export interface SourceSnapshotEntry {
  id: string;
  label: string;
  book: string;
  bookIndex: number;
  startSourceId: string;
  startSourceIndex: number;
  startWordIndex: number;
  endSourceId: string;
  endSourceIndex: number;
  endWordIndex: number;
}

export function deriveAbstractTopics(
  topicsSnapshot: unknown,
  content: unknown,
): SnapshotTag[] {
  if (!Array.isArray(topicsSnapshot)) return [];
  const bodyIds = collectInlineIds(content, 'topicMark', 'topicId');
  return (topicsSnapshot as SnapshotTag[]).filter((t) => t && t.id && !bodyIds.has(t.id));
}

export function deriveAbstractSages(
  sagesSnapshot: unknown,
  content: unknown,
): SnapshotTag[] {
  if (!Array.isArray(sagesSnapshot)) return [];
  const bodyIds = collectInlineIds(content, 'sageMark', 'sageId');
  return (sagesSnapshot as SnapshotTag[]).filter((s) => s && s.id && !bodyIds.has(s.id));
}

/**
 * Collects the composite range keys (i.e. snapshot-entry `id`s) of every
 * real (non-missing) sourceCitation in the body. Used by abstract/body
 * partitioning helpers below.
 */
function collectCitationKeys(content: unknown): Set<string> {
  const keys = new Set<string>();
  function walk(node: TipTapNode | unknown) {
    if (!node || typeof node !== 'object') return;
    const n = node as TipTapNode;
    if (n.type === 'sourceCitation') {
      const a = n.attrs ?? {};
      if (!a.missingText && typeof a.startSourceId === 'string') {
        keys.add(
          `${a.startSourceId as string}:${a.startWordIndex as number}-${
            a.endSourceId as string
          }:${a.endWordIndex as number}`,
        );
      }
    }
    if (Array.isArray(n.content)) n.content.forEach(walk);
  }
  walk(content);
  return keys;
}

export function deriveAbstractSources(
  sourcesSnapshot: unknown,
  content: unknown,
): SourceSnapshotEntry[] {
  if (!Array.isArray(sourcesSnapshot)) return [];
  const bodyKeys = collectCitationKeys(content);
  return (sourcesSnapshot as SourceSnapshotEntry[]).filter(
    (s) => s && s.id && !bodyKeys.has(s.id),
  );
}

export function deriveAbstractReferences(
  referencesSnapshot: unknown,
  content: unknown,
): ReferenceSnapshotEntry[] {
  if (!Array.isArray(referencesSnapshot)) return [];
  const bodyIds = collectInlineIds(content, 'referenceMark', 'articleId');
  return (referencesSnapshot as ReferenceSnapshotEntry[]).filter(
    (r) => r && r.articleId && !bodyIds.has(r.articleId),
  );
}

export function deriveBodyTopics(
  topicsSnapshot: unknown,
  content: unknown,
): SnapshotTag[] {
  if (!Array.isArray(topicsSnapshot)) return [];
  const bodyIds = collectInlineIds(content, 'topicMark', 'topicId');
  return (topicsSnapshot as SnapshotTag[]).filter((t) => t && t.id && bodyIds.has(t.id));
}

export function deriveBodySages(
  sagesSnapshot: unknown,
  content: unknown,
): SnapshotTag[] {
  if (!Array.isArray(sagesSnapshot)) return [];
  const bodyIds = collectInlineIds(content, 'sageMark', 'sageId');
  return (sagesSnapshot as SnapshotTag[]).filter((s) => s && s.id && bodyIds.has(s.id));
}

export function deriveBodySources(
  sourcesSnapshot: unknown,
  content: unknown,
): SourceSnapshotEntry[] {
  if (!Array.isArray(sourcesSnapshot)) return [];
  const bodyKeys = collectCitationKeys(content);
  return (sourcesSnapshot as SourceSnapshotEntry[]).filter(
    (s) => s && s.id && bodyKeys.has(s.id),
  );
}

export function deriveBodyReferences(
  referencesSnapshot: unknown,
  content: unknown,
): ReferenceSnapshotEntry[] {
  if (!Array.isArray(referencesSnapshot)) return [];
  const bodyIds = collectInlineIds(content, 'referenceMark', 'articleId');
  return (referencesSnapshot as ReferenceSnapshotEntry[]).filter(
    (r) => r && r.articleId && bodyIds.has(r.articleId),
  );
}

/**
 * Returns the deduplicated set of Source ids referenced by ANY range
 * citation in the content. Used by callers that need to load Source rows
 * from the DB before rendering (e.g. the opinion view page). Covers both
 * the start and end source of every range (often the same id).
 */
export function collectCitedSourceIds(content: unknown): string[] {
  const ids = new Set<string>();
  function walk(node: TipTapNode | unknown) {
    if (!node || typeof node !== 'object') return;
    const n = node as TipTapNode;
    if (n.type === 'sourceCitation') {
      const a = n.attrs ?? {};
      if (typeof a.startSourceId === 'string') ids.add(a.startSourceId as string);
      if (typeof a.endSourceId === 'string') ids.add(a.endSourceId as string);
    }
    if (Array.isArray(n.content)) n.content.forEach(walk);
  }
  walk(content);
  return Array.from(ids);
}

export interface SourceLookupRow {
  label: string;
  book: string;
  bookIndex: number;
  sourceIndex: number;
}

/**
 * Builds a snapshot purely from a TipTap content tree. Used for entities
 * that don't persist snapshot fields of their own (currently: opinion
 * responses) — the sidebar derives entries from whatever the body contains.
 * Source rows (book, bookIndex, sourceIndex) require a DB lookup, so the
 * caller passes a map. The map should cover every Source.id referenced by
 * any range's start or end.
 */
export function buildSnapshotFromContent(
  content: unknown,
  sourcesById: Map<string, SourceLookupRow>,
): {
  topicsSnapshot: SnapshotTag[];
  sagesSnapshot: SnapshotTag[];
  sourcesSnapshot: SourceSnapshotEntry[];
  referencesSnapshot: ReferenceSnapshotEntry[];
} {
  const topics = new Map<string, SnapshotTag>();
  const sages = new Map<string, SnapshotTag>();
  const sources = new Map<string, SourceSnapshotEntry>();
  const refs = new Map<string, ReferenceSnapshotEntry>();

  function walk(node: TipTapNode | unknown) {
    if (!node || typeof node !== 'object') return;
    const n = node as TipTapNode;
    const attrs = n.attrs ?? {};
    if (n.type === 'topicMark') {
      const id = attrs.topicId as string | undefined;
      if (id) topics.set(id, { id, text: (attrs.topicText as string) ?? '' });
    } else if (n.type === 'sageMark') {
      const id = attrs.sageId as string | undefined;
      if (id) sages.set(id, { id, text: (attrs.sageText as string) ?? '' });
    } else if (n.type === 'referenceMark') {
      const articleId = attrs.articleId as string | undefined;
      if (articleId && !refs.has(articleId)) {
        refs.set(articleId, {
          articleId,
          slug: (attrs.articleSlug as string) ?? '',
          title: (attrs.articleTitle as string) ?? '',
        });
      }
    } else if (n.type === 'sourceCitation') {
      if (attrs.missingText) return; // missing citations don't go into the snapshot
      const startSourceId = attrs.startSourceId;
      const endSourceId = attrs.endSourceId;
      const bookIndex = attrs.bookIndex;
      const startSourceIndex = attrs.startSourceIndex;
      const endSourceIndex = attrs.endSourceIndex;
      const startWordIndex = attrs.startWordIndex;
      const endWordIndex = attrs.endWordIndex;
      if (
        typeof startSourceId !== 'string' ||
        typeof endSourceId !== 'string' ||
        typeof bookIndex !== 'number' ||
        typeof startSourceIndex !== 'number' ||
        typeof endSourceIndex !== 'number' ||
        typeof startWordIndex !== 'number' ||
        typeof endWordIndex !== 'number'
      ) {
        return;
      }
      const id = `${startSourceId}:${startWordIndex}-${endSourceId}:${endWordIndex}`;
      if (sources.has(id)) return;
      const startRow = sourcesById.get(startSourceId);
      const endRow = sourcesById.get(endSourceId);
      if (!startRow || !endRow) return;
      const label = buildSourceRangeLabel(startRow.label, endRow.label);
      sources.set(id, {
        id,
        label,
        book: startRow.book,
        bookIndex,
        startSourceId,
        startSourceIndex,
        startWordIndex,
        endSourceId,
        endSourceIndex,
        endWordIndex,
      });
    }
    if (Array.isArray(n.content)) n.content.forEach(walk);
  }
  walk(content);

  return {
    topicsSnapshot: Array.from(topics.values()),
    sagesSnapshot: Array.from(sages.values()),
    sourcesSnapshot: Array.from(sources.values()),
    referencesSnapshot: Array.from(refs.values()),
  };
}

/**
 * Returns a Map<citationKey, number> mirroring `getCitationNumbers`
 * semantics (first occurrence wins; missing-source citations are excluded).
 * Used by read-only view pages to label body sources in the sidebar
 * consistently with the inline [n] badges. Keys are composite range keys.
 */
export function deriveSourceNumbers(content: unknown): Map<string, number> {
  const result = new Map<string, number>();
  let next = 1;
  function walk(node: TipTapNode | unknown) {
    if (!node || typeof node !== 'object') return;
    const n = node as TipTapNode;
    if (n.type === 'sourceCitation') {
      const a = n.attrs ?? {};
      if (!a.missingText && typeof a.startSourceId === 'string') {
        const key = `${a.startSourceId as string}:${a.startWordIndex as number}-${
          a.endSourceId as string
        }:${a.endWordIndex as number}`;
        if (!result.has(key)) result.set(key, next++);
      }
    }
    if (Array.isArray(n.content)) n.content.forEach(walk);
  }
  walk(content);
  return result;
}
