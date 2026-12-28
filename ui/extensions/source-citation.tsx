'use client';

import { useEffect, useReducer } from 'react';
import { Node, type Editor, type EditorEvents } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import {
  numberCitations,
  rangeKey,
  readCitationRange,
  type CitationRange,
} from '@/domain/content/citation';
import type { JsonObject } from '@/domain/json';
import { SourceTooltip } from '@/ui/components/tiptap-editor/source-tooltip';
import { insertAtom, removeNodes } from './atom-nodes';

const NODE_NAME = 'sourceCitation';

/** Every badge asks for the numbers after each edit, so they're worked out once per document. */
const numbersByDocument = new WeakMap<ProseMirrorNode, Map<number, number>>();

/** The [n] of each citation in the document, by its position. */
function getCitationNumbers(doc: ProseMirrorNode): Map<number, number> {
  const known = numbersByDocument.get(doc);
  if (known) return known;

  const positions: number[] = [];
  const citations: JsonObject[] = [];
  doc.descendants((node, position) => {
    if (node.type.name !== NODE_NAME) return;
    positions.push(position);
    citations.push(node.attrs);
  });
  const numbers = numberCitations(citations);
  const result = new Map(positions.map((position, index) => [position, numbers[index]]));
  numbersByDocument.set(doc, result);
  return result;
}

function SourceCitationView({ node, editor, getPos }: ReactNodeViewProps) {
  // A badge isn't rendered again when another one is added before it.
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    const handleTransaction = ({ transaction }: EditorEvents['transaction']) => {
      if (transaction.docChanged) rerender();
    };
    editor.on('transaction', handleTransaction);
    return () => {
      editor.off('transaction', handleTransaction);
    };
  }, [editor]);

  const position = getPos();
  const number =
    position === undefined ? undefined : getCitationNumbers(editor.state.doc).get(position);
  const range = readCitationRange(node.attrs);
  const badge = (
    <span className="cursor-default select-none rounded bg-amber-100 px-1 font-sans text-xs font-medium text-amber-800">
      [{number ?? '?'}]
    </span>
  );

  return (
    <NodeViewWrapper as="span">
      {range ? (
        <SourceTooltip range={range}>{badge}</SourceTooltip>
      ) : (
        <span title={`מקור חסר: ${node.attrs.missingText ?? ''}`}>{badge}</span>
      )}
    </NodeViewWrapper>
  );
}

/**
 * An [n] citation. It holds either a range (see CitationRange) or the free
 * text that describes a source missing from the catalog. The number follows
 * from the citation's place in the document and is never stored.
 */
export const SourceCitationExtension = Node.create({
  name: NODE_NAME,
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
    const range = readCitationRange(HTMLAttributes);
    return ['span', { ...HTMLAttributes, 'data-citation-key': range ? rangeKey(range) : '' }];
  },

  addNodeView() {
    return ReactNodeViewRenderer(SourceCitationView);
  },
});

/** A citation follows the selected text, unlike a mention, which replaces it. */
function insertCitation(editor: Editor, attrs: JsonObject) {
  editor.commands.setTextSelection(editor.state.selection.to);
  insertAtom(editor, NODE_NAME, attrs);
}

export function insertRangeCitation(editor: Editor, range: CitationRange) {
  insertCitation(editor, { ...range });
}

export function insertMissingSource(editor: Editor, missingText: string) {
  insertCitation(editor, { missingText });
}

/** The [n] a missing source would get if it were inserted now. */
export function nextCitationNumber(editor: Editor): number {
  const caret = editor.state.selection.to;
  const before = [...getCitationNumbers(editor.state.doc)]
    .filter(([position]) => position < caret)
    .map(([, number]) => number);
  return Math.max(0, ...before) + 1;
}

/** Removes every citation of a range. */
export function removeCitations(editor: Editor, key: string) {
  removeNodes(editor, (node) => {
    if (node.type.name !== NODE_NAME) return false;
    const range = readCitationRange(node.attrs);
    return range !== null && rangeKey(range) === key;
  });
}
