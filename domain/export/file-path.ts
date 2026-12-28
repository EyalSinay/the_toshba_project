import type { RevisionStatus } from '../types';

/** Characters that a file name on one of the systems, or a `[[…]]` link, can't hold. */
const UNSAFE = /[<>:"/\\|?*#^[\]\p{Cc}\p{Cf}]+/gu;
const RESERVED_ON_WINDOWS = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/;
/** Hebrew letters take two bytes, and most file systems stop at 255. */
const MAX_LENGTH = 80;

/**
 * A file name that reads like the text. When it can't be the text itself, or
 * could be mistaken for another name where letter case doesn't count, a piece of
 * the id keeps it apart from the names of other items.
 */
function fileName(text: string, id: string): string {
  const lowerCase = text.normalize('NFC').toLowerCase();
  const clean = lowerCase
    .replace(UNSAFE, '-')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_LENGTH)
    .replace(RESERVED_ON_WINDOWS, '-$&')
    .replace(/^[\s.]+|[\s.]+$/g, '');
  return clean === text ? clean : `${clean}-${id.slice(-6)}`;
}

/** The paths of the exported files, inside the `data` directory of the workspace. */
export const exportPath = {
  article: ({ slug, id }: { slug: string; id: string }) => `articles/${fileName(slug, id)}.md`,
  revision: ({ id, status }: { id: string; status: RevisionStatus }) =>
    `${status === 'Draft' ? 'drafts' : 'revisions'}/${id}.md`,
  opinion: (id: string) => `opinions/${id}.md`,
  cluster: (id: string) => `clusters/${id}.md`,
  printList: (id: string) => `print-lists/${id}.md`,
  topic: ({ id, text }: { id: string; text: string }) => `topics/${fileName(text, id)}.md`,
  sage: ({ id, text }: { id: string; text: string }) => `sages/${fileName(text, id)}.md`,
  sourceBook: ({ book, bookIndex }: { book: string; bookIndex: number }) =>
    `sources/${fileName(book, String(bookIndex))}.md`,
};

/** A link to an exported file. The label is shown instead of the path. */
export function wikiLink(path: string, label?: string): string {
  const target = path.replace(/\.md$/, '');
  const shown = label?.replace(/[[\]|\s]+/g, ' ').trim();
  return shown ? `[[${target}|${shown}]]` : `[[${target}]]`;
}
