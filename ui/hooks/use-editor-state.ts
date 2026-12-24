'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Editor } from '@tiptap/core';
import {
  getCitationList,
  getCitationNumbers,
  type CitationRange,
} from '@/ui/extensions/source-citation';
import type { DbSourceItem } from './use-sources';
import { buildSourceRangeLabel } from '@/lib/source-range-label';

/**
 * A row in the in-body sources list (sidebar bottom panel). Identified by
 * the citation's composite range key — duplicate citations with the same
 * key share a single row, with the [n] of their first occurrence.
 */
export interface BodySourceItem {
  /** Composite range key — also the snapshot-entry id. */
  id: string;
  label: string;
  number: number;
  /** Full citation range — passed to the sidebar tooltip. */
  range: CitationRange;
}

export interface SnapshotTag {
  id: string;
  text: string;
}

export interface ReferenceTag {
  articleId: string;
  slug: string;
  title: string;
}

/**
 * Snapshot entry for sources in the editor — mirrors the shape stored in
 * `Article.snapshot.sourcesSnapshot` (see `SourceSnapshotEntry` in
 * lib/derive-abstract-entries.ts). `id` is the composite range key.
 */
export interface SourceSnapshotItem {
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

export interface EditorSnapshot {
  topicsSnapshot: SnapshotTag[];
  sagesSnapshot: SnapshotTag[];
  sourcesSnapshot: SourceSnapshotItem[];
  referencesSnapshot: ReferenceTag[];
  contentLength: number;
}

function buildEntryFromRange(
  range: {
    bookIndex: number;
    startSourceId: string;
    startSourceIndex: number;
    startWordIndex: number;
    endSourceId: string;
    endSourceIndex: number;
    endWordIndex: number;
  },
  sources: DbSourceItem[],
): SourceSnapshotItem | null {
  const startSrc = sources.find((s) => s.id === range.startSourceId);
  const endSrc = sources.find((s) => s.id === range.endSourceId);
  if (!startSrc || !endSrc) return null;
  const id = `${range.startSourceId}:${range.startWordIndex}-${range.endSourceId}:${range.endWordIndex}`;
  return {
    id,
    label: buildSourceRangeLabel(startSrc.label, endSrc.label),
    book: startSrc.book,
    bookIndex: range.bookIndex,
    startSourceId: range.startSourceId,
    startSourceIndex: range.startSourceIndex,
    startWordIndex: range.startWordIndex,
    endSourceId: range.endSourceId,
    endSourceIndex: range.endSourceIndex,
    endWordIndex: range.endWordIndex,
  };
}

function deriveBodySourcesFromDoc(
  editor: Editor,
  sources: DbSourceItem[],
): BodySourceItem[] {
  const { citations, numbers } = getCitationNumbers(editor.state.doc);
  const seen = new Map<string, BodySourceItem>();
  citations.forEach((c, i) => {
    if (!c.range) return; // skip missing citations
    if (seen.has(c.key)) return;
    const entry = buildEntryFromRange(c.range, sources);
    if (!entry) return;
    seen.set(c.key, {
      id: c.key,
      label: entry.label,
      number: numbers[i],
      range: c.range,
    });
  });
  return Array.from(seen.values());
}

function deriveSnapshotFromDoc(
  editor: Editor,
  sources: DbSourceItem[],
  abstractTopics: SnapshotTag[],
  abstractSources: SourceSnapshotItem[],
  abstractSages: SnapshotTag[],
  abstractReferences: ReferenceTag[],
): EditorSnapshot {
  const { doc } = editor.state;
  const topicsMap = new Map<string, SnapshotTag>();
  const sagesMap = new Map<string, SnapshotTag>();
  const refsMap = new Map<string, ReferenceTag>();

  doc.descendants((node) => {
    if (node.type.name === 'topicMark') {
      topicsMap.set(node.attrs.topicId as string, {
        id: node.attrs.topicId as string,
        text: node.attrs.topicText as string,
      });
    } else if (node.type.name === 'sageMark') {
      sagesMap.set(node.attrs.sageId as string, {
        id: node.attrs.sageId as string,
        text: node.attrs.sageText as string,
      });
    } else if (node.type.name === 'referenceMark') {
      refsMap.set(node.attrs.articleId as string, {
        articleId: node.attrs.articleId as string,
        slug: node.attrs.articleSlug as string,
        title: node.attrs.articleTitle as string,
      });
    }
  });

  // Merge abstract entries (only if not already present in body)
  for (const t of abstractTopics) {
    if (!topicsMap.has(t.id)) topicsMap.set(t.id, t);
  }
  for (const s of abstractSages) {
    if (!sagesMap.has(s.id)) sagesMap.set(s.id, s);
  }
  for (const r of abstractReferences) {
    if (!refsMap.has(r.articleId)) refsMap.set(r.articleId, r);
  }

  // Build sourcesSnapshot from range citations in document order.
  const citations = getCitationList(doc);
  const sourcesMap = new Map<string, SourceSnapshotItem>();
  for (const c of citations) {
    if (!c.range) continue; // missing citations don't go into the snapshot
    if (sourcesMap.has(c.key)) continue;
    const entry = buildEntryFromRange(c.range, sources);
    if (entry) sourcesMap.set(c.key, entry);
  }
  // Merge abstract sources — full range entries, deduped by composite key.
  for (const s of abstractSources) {
    if (!sourcesMap.has(s.id)) sourcesMap.set(s.id, s);
  }

  const contentLength = editor.getText().length;

  return {
    topicsSnapshot: Array.from(topicsMap.values()),
    sagesSnapshot: Array.from(sagesMap.values()),
    sourcesSnapshot: Array.from(sourcesMap.values()),
    referencesSnapshot: Array.from(refsMap.values()),
    contentLength,
  };
}

export function useEditorState(
  editor: Editor | null,
  sources: DbSourceItem[],
  initialAbstractTopics: SnapshotTag[] = [],
  initialAbstractSources: SourceSnapshotItem[] = [],
  initialAbstractSages: SnapshotTag[] = [],
  initialAbstractReferences: ReferenceTag[] = [],
) {
  const [abstractTopics, setAbstractTopics] = useState<SnapshotTag[]>(initialAbstractTopics);
  const [abstractSources, setAbstractSources] = useState<SourceSnapshotItem[]>(
    initialAbstractSources,
  );
  const [abstractSages, setAbstractSages] = useState<SnapshotTag[]>(initialAbstractSages);
  const [abstractReferences, setAbstractReferences] = useState<ReferenceTag[]>(
    initialAbstractReferences,
  );
  const [snapshot, setSnapshot] = useState<EditorSnapshot>({
    topicsSnapshot: [],
    sagesSnapshot: [],
    sourcesSnapshot: [],
    referencesSnapshot: [],
    contentLength: 0,
  });
  const [bodySources, setBodySources] = useState<BodySourceItem[]>([]);

  const recompute = useCallback(() => {
    if (!editor) return;
    setSnapshot(
      deriveSnapshotFromDoc(
        editor,
        sources,
        abstractTopics,
        abstractSources,
        abstractSages,
        abstractReferences,
      ),
    );
    setBodySources(deriveBodySourcesFromDoc(editor, sources));
  }, [editor, sources, abstractTopics, abstractSources, abstractSages, abstractReferences]);

  // Recompute on every transaction that changes the document
  useEffect(() => {
    if (!editor) return;
    const handler = () => recompute();
    editor.on('transaction', handler);
    recompute(); // initial computation
    return () => {
      editor.off('transaction', handler);
    };
  }, [editor, recompute]);

  // Also recompute when abstract lists change
  useEffect(() => {
    recompute();
  }, [recompute]);

  const addAbstractTopic = useCallback((tag: SnapshotTag) => {
    setAbstractTopics((prev) => (prev.find((t) => t.id === tag.id) ? prev : [...prev, tag]));
  }, []);

  const addAbstractSource = useCallback((item: SourceSnapshotItem) => {
    setAbstractSources((prev) => (prev.find((s) => s.id === item.id) ? prev : [...prev, item]));
  }, []);

  const addAbstractSage = useCallback((tag: SnapshotTag) => {
    setAbstractSages((prev) => (prev.find((s) => s.id === tag.id) ? prev : [...prev, tag]));
  }, []);

  const addAbstractReference = useCallback((tag: ReferenceTag) => {
    setAbstractReferences((prev) =>
      prev.find((r) => r.articleId === tag.articleId) ? prev : [...prev, tag],
    );
  }, []);

  const removeAbstractTopic = useCallback((id: string) => {
    setAbstractTopics((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const removeAbstractSource = useCallback((id: string) => {
    setAbstractSources((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const removeAbstractSage = useCallback((id: string) => {
    setAbstractSages((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const removeAbstractReference = useCallback((articleId: string) => {
    setAbstractReferences((prev) => prev.filter((r) => r.articleId !== articleId));
  }, []);

  return {
    snapshot,
    bodySources,
    abstractTopics,
    abstractSources,
    abstractSages,
    abstractReferences,
    addAbstractTopic,
    addAbstractSource,
    addAbstractSage,
    addAbstractReference,
    removeAbstractTopic,
    removeAbstractSource,
    removeAbstractSage,
    removeAbstractReference,
  };
}
