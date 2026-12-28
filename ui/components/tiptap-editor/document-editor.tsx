'use client';

import { useEffect, useRef, useState } from 'react';
import { EditorContent } from '@tiptap/react';
import { DocumentLayout } from '@/ui/components/document-layout';
import { ErrorText } from '@/ui/components/error-text';
import { ImageVisibilityProvider } from '@/ui/components/image-visibility-context';
import type { PanelType } from '@/ui/extensions/keyboard-triggers';
import { insertReference } from '@/ui/extensions/reference-mark';
import { insertSage } from '@/ui/extensions/sage-mark';
import {
  insertMissingSource,
  insertRangeCitation,
  nextCitationNumber,
} from '@/ui/extensions/source-citation';
import { insertTopic } from '@/ui/extensions/topic-mark';
import type { DocumentEditorState } from '@/ui/hooks/use-document-editor';
import { api } from '@/ui/lib/api';
import type { SearchResult } from '@/ui/hooks/use-search';
import { ContentSidebar } from './content-sidebar';
import { EditorToolbar } from './editor-toolbar';
import { EntityPanel } from './entity-panel';
import { ImageUploadButton } from './image-upload-button';
import { SourcesPanel } from './sources-panel';

/** The author sees images before they are approved. */
const AUTHOR_VISIBILITY = { isOwner: true, imageStatuses: {} };

interface DocumentEditorProps {
  document: DocumentEditorState;
  /**
   * The revision being written. It allows what an opinion can't have: entries
   * that are not in the text, and reports of missing sources.
   */
  revisionId?: string;
  /** Only the revision's author may add images to it. */
  canUploadImages?: boolean;
  /** Shows the text as readers will see it. */
  preview?: boolean;
}

/** The toolbar, its insert panels, the text and the list of what it mentions. */
export function DocumentEditor({
  document,
  revisionId,
  canUploadImages = false,
  preview = false,
}: DocumentEditorProps) {
  const { editor, content, snapshot, attach, remove } = document;
  const [panel, setPanel] = useState<PanelType | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function closePanel() {
    // Before the panel goes away, or the keyboard focus would go with it.
    if (panelRef.current?.contains(window.document.activeElement)) editor?.view.focus();
    setPanel(null);
  }

  useEffect(() => {
    if (!editor) return;
    editor.on('openPanel', setPanel);
    return () => {
      editor.off('openPanel', setPanel);
    };
  }, [editor]);

  useEffect(() => {
    // Without the update event, which would count as a change by the user.
    editor?.setEditable(!preview, false);
  }, [editor, preview]);

  return (
    <DocumentLayout
      sidebar={
        <ContentSidebar
          content={content}
          snapshot={snapshot}
          onRemove={preview ? undefined : remove}
        />
      }
    >
      {document.sourcesFailed && (
        <div className="alert alert-error mb-3 flex items-center gap-3">
          <ErrorText>
            {revisionId
              ? 'פרטי המקורות המצוטטים לא נטענו, ולכן השינויים לא יישמרו.'
              : 'פרטי המקורות המצוטטים לא נטענו, ולכן חלקם חסרים ברשימה.'}
          </ErrorText>
          <button type="button" className="link" onClick={() => void document.reloadSources()}>
            ניסיון נוסף
          </button>
        </div>
      )}
      <div className="card">
        {editor && !preview && (
          <div className="sticky top-0 z-20">
            <EditorToolbar editor={editor} onOpenPanel={setPanel}>
              {revisionId && canUploadImages && (
                <ImageUploadButton editor={editor} revisionId={revisionId} />
              )}
            </EditorToolbar>
            <div ref={panelRef} className="relative">
              {panel === 'sources' && (
                <SourcesPanel
                  onInsert={(range) => insertRangeCitation(editor, range)}
                  onInsertMissing={async (text) => {
                    if (revisionId) {
                      await api(`/api/revisions/${revisionId}/missing-sources`, {
                        method: 'POST',
                        body: { citationNumber: nextCitationNumber(editor), text },
                      });
                    }
                    insertMissingSource(editor, text);
                  }}
                  onAttach={
                    revisionId ? (source) => attach({ sourcesSnapshot: [source] }) : undefined
                  }
                  onClose={closePanel}
                />
              )}
              {panel === 'topics' && (
                <EntityPanel
                  kind="topics"
                  onInsert={(topic) => insertTopic(editor, topic)}
                  onAttach={
                    revisionId
                      ? ({ id, text }) => attach({ topicsSnapshot: [{ id, text }] })
                      : undefined
                  }
                  onClose={closePanel}
                />
              )}
              {panel === 'sages' && (
                <EntityPanel
                  kind="sages"
                  onInsert={(sage) => insertSage(editor, sage)}
                  onAttach={
                    revisionId
                      ? ({ id, text }) => attach({ sagesSnapshot: [{ id, text }] })
                      : undefined
                  }
                  onClose={closePanel}
                />
              )}
              {panel === 'references' && (
                <EntityPanel
                  kind="articles"
                  onInsert={(article) => insertReference(editor, toReference(article))}
                  onAttach={
                    revisionId
                      ? (article) => attach({ referencesSnapshot: [toReference(article)] })
                      : undefined
                  }
                  onClose={closePanel}
                />
              )}
            </div>
          </div>
        )}
        <div className="prose mx-auto max-w-3xl px-5 py-8 sm:px-10">
          <ImageVisibilityProvider value={AUTHOR_VISIBILITY}>
            <EditorContent editor={editor} />
          </ImageVisibilityProvider>
        </div>
      </div>
    </DocumentLayout>
  );
}

function toReference({ id, slug = '', text }: SearchResult) {
  return { articleId: id, slug, title: text };
}
