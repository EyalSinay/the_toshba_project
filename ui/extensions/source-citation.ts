'use client';

import { Node } from '@tiptap/core';
import type { Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import type { ReactNodeViewProps } from '@tiptap/react';
import React from 'react';

/**
 * Range tuple stored on every real-source citation node. Word indexes are
 * 0-based into the source text after splitting on ` `. For a single source
 * the start and end source ids are identical; for a same-source single-word
 * focus the start/end word indexes are also identical.
 */
export interface CitationRange {
  bookIndex: number;
  startSourceId: string;
  startSourceIndex: number;
  startWordIndex: number;
  endSourceId: string;
  endSourceIndex: number;
  endWordIndex: number;
}

/** Deterministic key for de-dup + sidebar item lookup + [n] numbering. */
export function rangeKey(r: CitationRange): string {
  return `${r.startSourceId}:${r.startWordIndex}-${r.endSourceId}:${r.endWordIndex}`;
}

export interface CitationEntry {
  pos: number;
  range: CitationRange | null;
  missingText?: string;
  /** Stable key — composite range key for real citations, `__missing_<i>` for missing ones. */
  key: string;
}

function readRangeAttrs(attrs: Record<string, unknown>): CitationRange | null {
  const startSourceId = attrs.startSourceId;
  if (typeof startSourceId !== 'string') return null;
  const bookIndex = attrs.bookIndex;
  const startSourceIndex = attrs.startSourceIndex;
  const startWordIndex = attrs.startWordIndex;
  const endSourceId = attrs.endSourceId;
  const endSourceIndex = attrs.endSourceIndex;
  const endWordIndex = attrs.endWordIndex;
  if (
    typeof bookIndex !== 'number' ||
    typeof startSourceIndex !== 'number' ||
    typeof startWordIndex !== 'number' ||
    typeof endSourceId !== 'string' ||
    typeof endSourceIndex !== 'number' ||
    typeof endWordIndex !== 'number'
  ) {
    return null;
  }
  return {
    bookIndex,
    startSourceId,
    startSourceIndex,
    startWordIndex,
    endSourceId,
    endSourceIndex,
    endWordIndex,
  };
}

/**
 * Walks the document and returns every sourceCitation node in document
 * order, each tagged with a stable key (composite range key for real
 * citations, unique-per-occurrence sentinel for missing ones).
 */
export function getCitationList(doc: ProseMirrorNode): CitationEntry[] {
  const entries: CitationEntry[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'sourceCitation') return;
    const attrs = node.attrs as Record<string, unknown>;
    const missingText = attrs.missingText as string | null | undefined;
    if (missingText) {
      entries.push({
        pos,
        range: null,
        missingText,
        key: `__missing_${entries.length}`,
      });
      return;
    }
    const range = readRangeAttrs(attrs);
    if (!range) {
      // Defensive: a node with neither missingText nor a valid range
      // shouldn't exist, but if it does, treat it as missing-and-unique so
      // numbering doesn't collapse multiple broken nodes onto each other.
      entries.push({ pos, range: null, key: `__broken_${entries.length}` });
      return;
    }
    entries.push({ pos, range, key: rangeKey(range) });
  });
  return entries;
}

/**
 * Same as getCitationList, plus the [n] display number per citation.
 * Numbering rule: first occurrence of a key gets the next free number;
 * later occurrences of the same key reuse it. Missing/broken citations
 * each get a unique number because their keys are unique-per-occurrence.
 */
export function getCitationNumbers(doc: ProseMirrorNode): {
  citations: CitationEntry[];
  numbers: number[];
} {
  const citations = getCitationList(doc);
  const numbers: number[] = [];
  const keyToNumber = new Map<string, number>();
  let next = 1;
  for (const c of citations) {
    let n = keyToNumber.get(c.key);
    if (n === undefined) {
      n = next++;
      keyToNumber.set(c.key, n);
    }
    numbers.push(n);
  }
  return { citations, numbers };
}

/** NodeView component for rendering [n] badges */
function SourceCitationView({ node, editor }: ReactNodeViewProps) {
  // NodeViews don't re-render when sibling nodes change, so we subscribe to
  // doc-changing transactions and force a re-render. Without this, inserting a
  // citation before an existing one leaves the existing one's number stale
  // until a remount (e.g. page refresh).
  const [, forceRender] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    if (!editor) return;
    const handler = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (transaction.docChanged) forceRender();
    };
    editor.on('transaction', handler);
    return () => {
      editor.off('transaction', handler);
    };
  }, [editor]);

  const attrs = node.attrs as Record<string, unknown>;
  const missingText = attrs.missingText as string | null | undefined;
  const range = readRangeAttrs(attrs);
  const myKey = missingText ? null : range ? rangeKey(range) : null;

  const { citations, numbers } = getCitationNumbers(editor.state.doc);
  let displayNumber: number | string = '?';
  if (missingText) {
    // Find this specific instance by document position to match the
    // __missing_<index> sentinel order.
    // (NodeView doesn't have direct access to pos; locate by attrs identity.)
    for (let i = 0; i < citations.length; i++) {
      if (citations[i].missingText === missingText && citations[i].range === null) {
        displayNumber = numbers[i];
        // Don't break — there may be multiple missing citations with the
        // same text; we want the FIRST unmatched instance. Realistically,
        // each missing citation has a unique text since it's free-form.
        break;
      }
    }
  } else if (myKey) {
    for (let i = 0; i < citations.length; i++) {
      if (citations[i].key === myKey) {
        displayNumber = numbers[i];
        break;
      }
    }
  }

  return React.createElement(
    NodeViewWrapper,
    { as: 'span' },
    React.createElement(
      'span',
      {
        className:
          'source-citation inline-block rounded bg-amber-100 px-1 text-xs font-medium text-amber-800 cursor-default select-none',
        'data-citation-key': myKey ?? '',
      },
      `[${displayNumber}]`,
    ),
  );
}

/**
 * Inline atom node representing a source citation [n].
 *
 * For real-source citations: carries the full range tuple (bookIndex +
 * start/end source ids/indexes + start/end word indexes). The [n] display
 * number is derived from document order — never stored on the node.
 *
 * For missing-source citations: `missingText` carries the free-form
 * description; range fields stay null.
 */
export const SourceCitationExtension = Node.create({
  name: 'sourceCitation',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      bookIndex: { default: null },
      startSourceId: { default: null },
      startSourceIndex: { default: null },
      startWordIndex: { default: null },
      endSourceId: { default: null },
      endSourceIndex: { default: null },
      endWordIndex: { default: null },
      missingText: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-citation-key]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const range = readRangeAttrs(HTMLAttributes as Record<string, unknown>);
    return [
      'span',
      {
        ...HTMLAttributes,
        'data-citation-key': range ? rangeKey(range) : '',
        class: 'source-citation',
      },
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(SourceCitationView);
  },
});

/** Inserts a real range citation at the current cursor position. */
export function insertRangeCitation(editor: Editor, range: CitationRange) {
  editor
    .chain()
    .focus()
    .insertContent({
      type: 'sourceCitation',
      attrs: {
        bookIndex: range.bookIndex,
        startSourceId: range.startSourceId,
        startSourceIndex: range.startSourceIndex,
        startWordIndex: range.startWordIndex,
        endSourceId: range.endSourceId,
        endSourceIndex: range.endSourceIndex,
        endWordIndex: range.endWordIndex,
        missingText: null,
      },
    })
    .run();
}

/** Inserts a "missing source" citation with free-form text. */
export function insertMissingSourceCitation(editor: Editor, missingText: string) {
  editor
    .chain()
    .focus()
    .insertContent({
      type: 'sourceCitation',
      attrs: {
        bookIndex: null,
        startSourceId: null,
        startSourceIndex: null,
        startWordIndex: null,
        endSourceId: null,
        endSourceIndex: null,
        endWordIndex: null,
        missingText,
      },
    })
    .run();
}

/**
 * Removes every sourceCitation node whose composite range key equals the
 * given key. The remaining citations' numbering recomputes automatically
 * (NodeView derives [n] from document order on each render).
 *
 * Missing-source citations can't be removed by key (each one has a unique
 * sentinel key) — delete them inline in the editor instead.
 */
export function removeRangeCitationByKey(editor: Editor, key: string) {
  const { doc, tr } = editor.state;
  const positions: { from: number; to: number }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'sourceCitation') return;
    const attrs = node.attrs as Record<string, unknown>;
    if (attrs.missingText) return;
    const range = readRangeAttrs(attrs);
    if (range && rangeKey(range) === key) {
      positions.push({ from: pos, to: pos + node.nodeSize });
    }
  });
  for (let i = positions.length - 1; i >= 0; i--) {
    tr.delete(positions[i].from, positions[i].to);
  }
  if (tr.docChanged) {
    editor.view.dispatch(tr);
  }
}
