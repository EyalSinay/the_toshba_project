import type { JsonObject, JsonValue } from '@/domain/json';
import type { ContentNode } from './document';
import {
  numberCitations,
  rangeKey,
  readCitationRange,
  toCitationRange,
  type CitationRange,
} from './citation';
import { buildSourceRangeLabel } from './source-range-label';

/** A topic or a sage. */
export interface TagEntry {
  id: string;
  text: string;
}

export interface ReferenceEntry {
  articleId: string;
  slug: string;
  title: string;
}

/**
 * A cited range. `id` is its range key. The range fields are repeated here so
 * that the articles list can sort and filter by source without a join.
 */
export interface SourceEntry extends CitationRange {
  id: string;
  label: string;
  book: string;
}

/** Everything a document mentions, in its text or only attached to it. */
export interface Snapshot {
  topicsSnapshot: TagEntry[];
  sagesSnapshot: TagEntry[];
  sourcesSnapshot: SourceEntry[];
  referencesSnapshot: ReferenceEntry[];
}

/** What is saved with a text. An absent field stays as it was. */
export type SnapshotInput = Partial<Snapshot> & { contentLength?: number };

export const EMPTY_SNAPSHOT: Snapshot = {
  topicsSnapshot: [],
  sagesSnapshot: [],
  sourcesSnapshot: [],
  referencesSnapshot: [],
};

export interface SnapshotSource {
  label: string;
  book: string;
}

/** Visits every node in document order. */
function walk(node: ContentNode, visit: (node: ContentNode) => void): void {
  visit(node);
  node.content?.forEach((child) => walk(child, visit));
}

function text(value: JsonValue | undefined): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Collects what the text itself mentions, each entry once. A citation whose
 * source is not in `sourcesById` has no label to show and is left out.
 */
export function snapshotOfContent(
  content: ContentNode,
  sourcesById: ReadonlyMap<string, SnapshotSource>,
): Snapshot {
  const topics = new Map<string, TagEntry>();
  const sages = new Map<string, TagEntry>();
  const references = new Map<string, ReferenceEntry>();
  const sources = new Map<string, SourceEntry>();

  function addOnce<T>(map: Map<string, T>, id: JsonValue | undefined, build: (id: string) => T) {
    if (typeof id === 'string' && id && !map.has(id)) map.set(id, build(id));
  }

  walk(content, ({ type, attrs = {} }) => {
    if (type === 'topicMark') {
      addOnce(topics, attrs.topicId, (id) => ({ id, text: text(attrs.topicText) }));
    } else if (type === 'sageMark') {
      addOnce(sages, attrs.sageId, (id) => ({ id, text: text(attrs.sageText) }));
    } else if (type === 'referenceMark') {
      addOnce(references, attrs.articleId, (articleId) => ({
        articleId,
        slug: text(attrs.articleSlug),
        title: text(attrs.articleTitle),
      }));
    } else if (type === 'sourceCitation') {
      const range = readCitationRange(attrs);
      const start = range && sourcesById.get(range.startSourceId);
      const end = range && sourcesById.get(range.endSourceId);
      if (range && start && end) {
        addOnce(sources, rangeKey(range), () => sourceEntry(range, start, end));
      }
    }
  });

  return {
    topicsSnapshot: [...topics.values()],
    sagesSnapshot: [...sages.values()],
    sourcesSnapshot: [...sources.values()],
    referencesSnapshot: [...references.values()],
  };
}

export function sourceEntry(
  range: CitationRange,
  start: SnapshotSource,
  end: SnapshotSource,
): SourceEntry {
  return {
    id: rangeKey(range),
    label: buildSourceRangeLabel(start.label, end.label),
    book: start.book,
    ...toCitationRange(range),
  };
}

function mergeBy<T>(first: T[], second: T[], key: (entry: T) => string): T[] {
  const known = new Set(first.map(key));
  return [...first, ...second.filter((entry) => !known.has(key(entry)))];
}

const byId = (entry: { id: string }) => entry.id;
const byArticleId = (entry: ReferenceEntry) => entry.articleId;

/** Adds the entries of `extra` that `base` doesn't hold. */
export function mergeSnapshots(base: Snapshot, extra: Snapshot): Snapshot {
  return {
    topicsSnapshot: mergeBy(base.topicsSnapshot, extra.topicsSnapshot, byId),
    sagesSnapshot: mergeBy(base.sagesSnapshot, extra.sagesSnapshot, byId),
    sourcesSnapshot: mergeBy(base.sourcesSnapshot, extra.sourcesSnapshot, byId),
    referencesSnapshot: mergeBy(base.referencesSnapshot, extra.referencesSnapshot, byArticleId),
  };
}

function splitBy<T>(entries: T[] | undefined, mentioned: Set<string>, key: (entry: T) => string) {
  const list = entries ?? [];
  return {
    body: list.filter((entry) => mentioned.has(key(entry))),
    abstract: list.filter((entry) => !mentioned.has(key(entry))),
  };
}

/** Separates what a document's text mentions from what is only attached to it. */
export function splitSnapshot(
  snapshot: Partial<Snapshot>,
  content: ContentNode,
): { body: Snapshot; abstract: Snapshot } {
  const mentioned = {
    topics: new Set<string>(),
    sages: new Set<string>(),
    references: new Set<string>(),
    sources: new Set<string>(),
  };
  walk(content, ({ type, attrs = {} }) => {
    if (type === 'topicMark') mentioned.topics.add(text(attrs.topicId));
    else if (type === 'sageMark') mentioned.sages.add(text(attrs.sageId));
    else if (type === 'referenceMark') mentioned.references.add(text(attrs.articleId));
    else if (type === 'sourceCitation') {
      const range = readCitationRange(attrs);
      if (range) mentioned.sources.add(rangeKey(range));
    }
  });

  const topics = splitBy(snapshot.topicsSnapshot, mentioned.topics, byId);
  const sages = splitBy(snapshot.sagesSnapshot, mentioned.sages, byId);
  const sources = splitBy(snapshot.sourcesSnapshot, mentioned.sources, byId);
  const references = splitBy(snapshot.referencesSnapshot, mentioned.references, byArticleId);
  const side = (name: 'body' | 'abstract'): Snapshot => ({
    topicsSnapshot: topics[name],
    sagesSnapshot: sages[name],
    sourcesSnapshot: sources[name],
    referencesSnapshot: references[name],
  });
  return { body: side('body'), abstract: side('abstract') };
}

function citationAttrs(content: ContentNode): JsonObject[] {
  const citations: JsonObject[] = [];
  walk(content, ({ type, attrs = {} }) => {
    if (type === 'sourceCitation') citations.push(attrs);
  });
  return citations;
}

/** The [n] of each cited range, by range key, as shown in the text. */
export function citationNumbersByKey(content: ContentNode): Map<string, number> {
  const citations = citationAttrs(content);
  const numbers = numberCitations(citations);
  const byKey = new Map<string, number>();
  citations.forEach((attrs, index) => {
    const range = readCitationRange(attrs);
    if (range) byKey.set(rangeKey(range), numbers[index]);
  });
  return byKey;
}

export interface MissingSourceNote {
  number: number;
  text: string;
}

/** The sources described in words because the catalog doesn't have them. */
export function missingSourceNotes(content: ContentNode): MissingSourceNote[] {
  const citations = citationAttrs(content);
  const numbers = numberCitations(citations);
  return citations.flatMap(({ missingText }, index) =>
    text(missingText) ? [{ number: numbers[index], text: text(missingText) }] : [],
  );
}

/** Ids of the sources at both ends of every cited range. */
export function citedSourceIds(content: ContentNode): string[] {
  const ranges = citationAttrs(content).map(readCitationRange);
  return [
    ...new Set(ranges.flatMap((range) => (range ? [range.startSourceId, range.endSourceId] : []))),
  ];
}
