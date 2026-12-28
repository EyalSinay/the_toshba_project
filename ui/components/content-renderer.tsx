'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import { documentExtensions, toDocument } from '@/ui/extensions/document';
import { ImageVisibilityProvider } from '@/ui/components/image-visibility-context';
import type { ContentNode } from '@/domain/content/document';
import type { ImageStatusMap } from '@/lib/image-status-map';

interface ContentRendererProps {
  content: ContentNode;
  isOwner: boolean;
  imageStatuses: ImageStatusMap;
  className?: string;
}

/**
 * Read-only TipTap viewer. Renders TipTap JSON including custom nodes/marks:
 * source citations ([n]), topic marks, sage marks, article references.
 */
export function ContentRenderer({
  content,
  isOwner,
  imageStatuses,
  className = '',
}: ContentRendererProps) {
  const document = toDocument(content);
  const editor = useEditor(
    {
      extensions: documentExtensions,
      content: document,
      editable: false,
      immediatelyRender: false,
    },
    // The editor reads its content once, so another content needs another editor.
    [JSON.stringify(document)],
  );

  if (!document) {
    return <p className="text-gray-600">(אין תוכן)</p>;
  }

  return (
    <div className={className} dir="rtl">
      <div className="prose">
        <ImageVisibilityProvider value={{ isOwner, imageStatuses }}>
          <EditorContent editor={editor} />
        </ImageVisibilityProvider>
      </div>
    </div>
  );
}
