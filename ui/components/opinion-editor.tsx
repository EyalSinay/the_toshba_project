'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { ContentNode } from '@/domain/content/document';
import type { Source } from '@/domain/source/catalog';
import { useAutoSave } from '@/ui/hooks/use-auto-save';
import { useBeforeUnload } from '@/ui/hooks/use-before-unload';
import { useDocumentEditor } from '@/ui/hooks/use-document-editor';
import { api } from '@/ui/lib/api';
import { DeleteOpinionButton } from './delete-opinion-button';
import { OpinionClusterControls } from './opinion-cluster-controls';
import { SaveStatus } from './save-status';
import { DocumentEditor } from './tiptap-editor/document-editor';

interface OpinionEditorProps {
  responseId: string;
  initialContent: ContentNode;
  /** The sources that `initialContent` cites. */
  initialSources: Source[];
  initialClusterId: string;
  isPublished: boolean;
  articlePath: string;
}

/**
 * Edits an opinion, saving as the author types. An opinion is hidden from the
 * community while it's being edited, so every save also unpublishes it.
 */
export function OpinionEditor({
  responseId,
  initialContent,
  initialSources,
  initialClusterId,
  isPublished,
  articlePath,
}: OpinionEditorProps) {
  const router = useRouter();
  const url = `/api/opinions/${responseId}`;
  const document = useDocumentEditor({ initialContent, initialSources, onChange: () => touch() });
  const { status, error, touch, flush, discard, isUnsaved, isStuck } = useAutoSave({
    save: () =>
      api(url, { method: 'PATCH', body: { content: document.content, published: false } }),
    // Pages the browser keeps for the Back button still show the text from before.
    onLeave: () => router.refresh(),
  });
  useBeforeUnload(isUnsaved, isStuck);

  // The edit button unpublishes first; this covers opening the address directly.
  useEffect(() => {
    if (!isPublished) return;
    // Every later save unpublishes too, so a failure here heals by itself.
    api(url, { method: 'PATCH', body: { published: false } }).catch(() => {});
  }, [isPublished, url]);

  return (
    <div className="space-y-5">
      <OpinionClusterControls responseId={responseId} initialClusterId={initialClusterId} />
      <DocumentEditor document={document} />
      <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-4">
        <SaveStatus status={status} error={error} onRetry={flush} />
        <div className="ms-auto">
          <DeleteOpinionButton
            responseId={responseId}
            onDelete={discard}
            redirectTo={articlePath}
          />
        </div>
      </div>
    </div>
  );
}
