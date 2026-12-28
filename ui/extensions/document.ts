import type { JSONContent } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import type { ContentNode } from '@/domain/content/document';
import { ImageNodeExtension } from './image-node';
import { ReferenceMarkExtension } from './reference-mark';
import { SageMarkExtension } from './sage-mark';
import { SourceCitationExtension } from './source-citation';
import { TableExtensions } from './table';
import { TopicMarkExtension } from './topic-mark';

/** What a document can hold. Editors and viewers must agree, or saved nodes vanish. */
export const documentExtensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  SourceCitationExtension,
  TopicMarkExtension,
  SageMarkExtension,
  ReferenceMarkExtension,
  ImageNodeExtension,
  ...TableExtensions,
];

/** A document that was never written is stored as `{}`, which the editor can't read. */
export function toDocument(content: ContentNode): JSONContent | null {
  return content.type ? content : null;
}
