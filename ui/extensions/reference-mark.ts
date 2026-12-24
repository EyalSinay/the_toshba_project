import { Node, type Editor } from '@tiptap/core';
import type { ReferenceEntry } from '@/domain/content/snapshot';
import { getSelectedText, insertAtom, removeNodes } from './atom-nodes';

/**
 * Atomic inline node for an internal article reference. Cursor cannot be
 * placed inside; deleting one character removes the whole entity.
 */
export const ReferenceMarkExtension = Node.create({
  name: 'referenceMark',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      articleId: { default: null },
      articleSlug: { default: null },
      articleTitle: { default: '' },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'a[data-article-id]',
        getAttrs: (el) => {
          return {
            articleId: el.getAttribute('data-article-id'),
            articleSlug: el.getAttribute('data-article-slug') ?? '',
            articleTitle: el.textContent ?? '',
          };
        },
      },
    ];
  },

  renderHTML({ node }) {
    return [
      'a',
      {
        href: `/articles/${encodeURIComponent(node.attrs.articleSlug)}`,
        target: '_blank',
        rel: 'noopener noreferrer',
        'data-article-id': node.attrs.articleId,
        'data-article-slug': node.attrs.articleSlug,
        class: 'reference-mark text-blue-600 underline cursor-pointer',
      },
      node.attrs.articleTitle,
    ];
  },

  renderText({ node }) {
    return (node.attrs.articleTitle as string) ?? '';
  },
});

export function insertReference(editor: Editor, reference: ReferenceEntry) {
  insertAtom(editor, 'referenceMark', {
    articleId: reference.articleId,
    articleSlug: reference.slug,
    articleTitle: getSelectedText(editor) || reference.title,
  });
}

export function removeReferenceMarks(editor: Editor, articleId: string) {
  removeNodes(
    editor,
    (node) => node.type.name === 'referenceMark' && node.attrs.articleId === articleId,
  );
}
