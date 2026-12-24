import type { Editor } from '@tiptap/core';
import type { TagEntry } from '@/domain/content/snapshot';
import { createTagNode, getSelectedText, insertAtom, removeNodes } from './atom-nodes';

export const SageMarkExtension = createTagNode({
  name: 'sageMark',
  idAttribute: 'sageId',
  textAttribute: 'sageText',
  dataAttribute: 'data-sage-id',
  className: 'sage-mark rounded bg-green-100 px-1 text-green-800',
});

export function insertSage(editor: Editor, sage: TagEntry) {
  insertAtom(editor, 'sageMark', {
    sageId: sage.id,
    sageText: getSelectedText(editor) || sage.text,
  });
}

export function removeSageMarks(editor: Editor, sageId: string) {
  removeNodes(editor, (node) => node.type.name === 'sageMark' && node.attrs.sageId === sageId);
}
