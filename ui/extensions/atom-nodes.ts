import { Node, type Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { JsonObject } from '@/domain/json';

interface TagNodeOptions {
  name: string;
  idAttribute: string;
  textAttribute: string;
  dataAttribute: string;
  className: string;
}

/**
 * An inline mention of a named entity. The caret can't enter it, and deleting
 * one character removes all of it.
 */
export function createTagNode(options: TagNodeOptions) {
  const { name, idAttribute, textAttribute, dataAttribute, className } = options;
  return Node.create({
    name,
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,

    addAttributes() {
      return { [idAttribute]: { default: null }, [textAttribute]: { default: '' } };
    },

    parseHTML() {
      return [
        {
          tag: `span[${dataAttribute}]`,
          getAttrs: (element) => ({
            [idAttribute]: element.getAttribute(dataAttribute),
            [textAttribute]: element.textContent ?? '',
          }),
        },
      ];
    },

    renderHTML({ node }) {
      return [
        'span',
        { [dataAttribute]: node.attrs[idAttribute], class: className },
        node.attrs[textAttribute],
      ];
    },

    // Counts the mention in the document's text length.
    renderText({ node }) {
      return node.attrs[textAttribute] ?? '';
    },
  });
}

/** The selected text, which a new mention replaces and keeps as its own text. */
export function getSelectedText(editor: Editor): string {
  const { from, to } = editor.state.selection;
  return editor.state.doc.textBetween(from, to);
}

/** Inserts a node at the caret, in place of the selection if there is one. */
export function insertAtom(editor: Editor, type: string, attrs: JsonObject) {
  editor.chain().focus().deleteSelection().insertContent({ type, attrs }).run();
}

/** Removes every node that matches, as one undoable step. */
export function removeNodes(editor: Editor, matches: (node: ProseMirrorNode) => boolean) {
  const { doc, tr } = editor.state;
  doc.descendants((node, position) => {
    if (!matches(node)) return;
    const from = tr.mapping.map(position);
    tr.delete(from, from + node.nodeSize);
  });
  if (tr.docChanged) editor.view.dispatch(tr);
}
