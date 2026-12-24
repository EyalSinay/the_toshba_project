'use client';

import { Node, type Editor } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { useImageVisibility } from '@/ui/components/image-visibility-context';

function ImageNodeView({ node }: ReactNodeViewProps) {
  const { src, imageId } = node.attrs;
  const { isOwner, imageStatuses } = useImageVisibility();
  const status = isOwner ? 'Approved' : imageStatuses[imageId];

  return (
    <NodeViewWrapper className="my-4">
      {status === 'Approved' && (
        // Uploads are served by the app itself, at their original size.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="mx-auto max-w-full rounded-md" draggable={false} />
      )}
      {status !== 'Approved' && status !== 'Rejected' && (
        <p className="rounded-md border border-dashed border-gray-300 bg-gray-50 px-3 py-4 text-center text-sm text-gray-600">
          תמונה שממתינה לאישור הנהלה
        </p>
      )}
    </NodeViewWrapper>
  );
}

export const ImageNodeExtension = Node.create({
  name: 'uploadedImage',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: '', parseHTML: (element) => element.getAttribute('data-src') },
      imageId: { default: '', parseHTML: (element) => element.getAttribute('data-image-id') },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="uploaded-image"]' }];
  },

  renderHTML({ node }) {
    const { src, imageId } = node.attrs;
    return [
      'div',
      { 'data-type': 'uploaded-image', 'data-src': src, 'data-image-id': imageId },
      ['img', { src, alt: '' }],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
});

export function insertImage(editor: Editor, attrs: { src: string; imageId: string }) {
  editor.chain().focus().insertContent({ type: 'uploadedImage', attrs }).run();
}
