'use client';

import { useMemo, useState } from 'react';
import { useEditor } from '@tiptap/react';
import type { ContentNode } from '@/domain/content/document';
import {
  EMPTY_SNAPSHOT,
  mergeSnapshots,
  snapshotOfContent,
  type Snapshot,
} from '@/domain/content/snapshot';
import type { Source } from '@/domain/source/catalog';
import { documentExtensions, toDocument } from '@/ui/extensions/document';
import { KeyboardTriggersExtension } from '@/ui/extensions/keyboard-triggers';
import { removeReferenceMarks } from '@/ui/extensions/reference-mark';
import { removeSageMarks } from '@/ui/extensions/sage-mark';
import { removeCitations } from '@/ui/extensions/source-citation';
import { removeTopicMarks } from '@/ui/extensions/topic-mark';
import { useCitedSources } from './use-sources';

const extensions = [...documentExtensions, KeyboardTriggersExtension];

const REMOVE_FROM_TEXT = {
  topicsSnapshot: removeTopicMarks,
  sagesSnapshot: removeSageMarks,
  sourcesSnapshot: removeCitations,
  referencesSnapshot: removeReferenceMarks,
};

interface DocumentEditorOptions {
  initialContent: ContentNode;
  /** The sources that `initialContent` cites. */
  initialSources: Source[];
  /** Entries that are attached to the document without being in its text. */
  initialAttached?: Snapshot;
  /** Called after the user changes the text or the attached entries. */
  onChange: () => void;
}

export type DocumentEditorState = ReturnType<typeof useDocumentEditor>;

/** A rich-text document together with everything it mentions. */
export function useDocumentEditor({
  initialContent,
  initialSources,
  initialAttached = EMPTY_SNAPSHOT,
  onChange,
}: DocumentEditorOptions) {
  const [content, setContent] = useState(initialContent);
  const [attached, setAttached] = useState(initialAttached);
  const { byId: sourcesById, isReady, isError, reload } = useCitedSources(content, initialSources);

  const editor = useEditor({
    extensions,
    content: toDocument(initialContent),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'min-h-96 focus:outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'תוכן',
      },
    },
    onUpdate: ({ editor: updated }) => {
      setContent(updated.getJSON());
      onChange();
    },
  });

  const snapshot = useMemo(
    () => mergeSnapshots(snapshotOfContent(content, sourcesById), attached),
    [content, sourcesById, attached],
  );

  function attach(entries: Partial<Snapshot>) {
    setAttached((current) => mergeSnapshots(current, { ...EMPTY_SNAPSHOT, ...entries }));
    onChange();
  }

  function remove(kind: keyof Snapshot, id: string) {
    if (editor) REMOVE_FROM_TEXT[kind](editor, id);
    setAttached((current) => ({
      ...current,
      [kind]: current[kind].filter(
        (entry) => ('articleId' in entry ? entry.articleId : entry.id) !== id,
      ),
    }));
    onChange();
  }

  return {
    editor,
    content,
    snapshot,
    /** False while a cited source is loading: the snapshot lacks it until then. */
    isSnapshotComplete: isReady,
    sourcesFailed: isError,
    reloadSources: reload,
    attach,
    remove,
  };
}
