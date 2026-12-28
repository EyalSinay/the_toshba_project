'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { EditorData } from '@/application/revision/load-editor-data';
import type { EditorMode } from '@/lib/revision-paths';
import { useAutoSave } from '@/ui/hooks/use-auto-save';
import { useBeforeUnload } from '@/ui/hooks/use-before-unload';
import { useDocumentEditor } from '@/ui/hooks/use-document-editor';
import { api } from '@/ui/lib/api';
import { MinorChangeEditorActions } from './minor-change-editor-actions';
import { RevisionEditorActions } from './revision-editor-actions';
import { SaveStatus } from './save-status';
import { DocumentEditor } from './tiptap-editor/document-editor';

interface RevisionEditorProps {
  data: EditorData;
  mode: EditorMode;
  viewPath: string;
  afterDeletePath: string;
}

/**
 * Edits a draft, saving as the user types, or a minor-change request, which is
 * only sent when the user says so.
 */
export function RevisionEditor({ data, mode, viewPath, afterDeletePath }: RevisionEditorProps) {
  const router = useRouter();
  const isMinorChange = mode === 'mcr';
  const revisionId = data.revision.id;
  const [title, setTitle] = useState(data.title);
  const [preview, setPreview] = useState(false);
  const [hasUnsentChange, setHasUnsentChange] = useState(false);

  const document = useDocumentEditor({
    initialContent: data.content,
    initialSources: data.sources,
    initialAttached: data.attached,
    onChange: handleChange,
  });

  function getPayload() {
    return {
      title,
      content: document.content,
      snapshot: { ...document.snapshot, contentLength: document.editor?.getText().length ?? 0 },
    };
  }

  const autoSave = useAutoSave({
    save: () => api(`/api/revisions/${revisionId}`, { method: 'PATCH', body: getPayload() }),
    ready: document.isSnapshotComplete,
    // Pages the browser keeps for the Back button still show the text from before.
    onLeave: () => router.refresh(),
  });

  const { status, error, touch, flush, discard, isUnsaved, isStuck } = autoSave;

  function handleChange() {
    if (isMinorChange) setHasUnsentChange(true);
    else touch();
  }

  useBeforeUnload(
    isMinorChange ? hasUnsentChange : isUnsaved,
    isMinorChange ? hasUnsentChange : isStuck,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-64 flex-1">
          <span className="field-label">כותרת</span>
          <input
            type="text"
            className="field font-serif text-lg"
            maxLength={300}
            required
            value={title}
            disabled={preview}
            onChange={(event) => {
              setTitle(event.target.value);
              handleChange();
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-secondary"
          aria-pressed={preview}
          onClick={() => setPreview(!preview)}
        >
          {preview ? 'חזרה לעריכה' : 'תצוגה מקדימה'}
        </button>
      </div>

      <DocumentEditor
        document={document}
        revisionId={revisionId}
        canUploadImages={data.isAuthor}
        preview={preview}
      />

      {!isMinorChange && <SaveStatus status={status} error={error} onRetry={flush} />}

      {isMinorChange ? (
        <MinorChangeEditorActions
          revisionId={revisionId}
          request={data.minorChange}
          getPayload={getPayload}
          canSend={document.isSnapshotComplete}
          onMessageChange={() => setHasUnsentChange(true)}
          onDone={() => setHasUnsentChange(false)}
          viewPath={viewPath}
        />
      ) : (
        <RevisionEditorActions
          revisionId={revisionId}
          saveNow={flush}
          canSubmit={document.isSnapshotComplete}
          onDelete={discard}
          viewPath={viewPath}
          afterDeletePath={afterDeletePath}
        />
      )}
    </div>
  );
}
