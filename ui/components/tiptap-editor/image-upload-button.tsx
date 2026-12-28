'use client';

import { Image as ImageIcon } from 'lucide-react';
import { useRef } from 'react';
import type { Editor } from '@tiptap/core';
import { insertImage } from '@/ui/extensions/image-node';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ToolbarButton } from './editor-toolbar';

interface ImageUploadButtonProps {
  editor: Editor;
  revisionId: string;
}

export function ImageUploadButton({ editor, revisionId }: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { pending, error, run } = useAction();

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    void run(async () => {
      const body = new FormData();
      body.append('file', file);
      const image = await api<{ id: string; url: string }>(`/api/revisions/${revisionId}/images`, {
        method: 'POST',
        body,
      });
      insertImage(editor, { src: image.url, imageId: image.id });
    }).finally(() => {
      // Lets the same file be picked again.
      input.value = '';
    });
  }

  return (
    <>
      <ToolbarButton
        title="העלאת תמונה"
        onClick={() => inputRef.current?.click()}
        disabled={pending}
      >
        <ImageIcon className="size-4" />
        {pending ? 'מעלה…' : 'תמונה'}
      </ToolbarButton>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        aria-label="העלאת תמונה"
        onChange={handleChange}
        className="hidden"
      />
      <ErrorText>{error}</ErrorText>
    </>
  );
}
