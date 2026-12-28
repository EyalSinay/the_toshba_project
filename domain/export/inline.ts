import { rangeKey, readCitationRange } from '../content/citation';
import type { ContentMark, ContentNode } from '../content/document';
import { wikiLink } from './file-path';

/** What a document points at, looked up in advance. Paths are of exported files. */
export interface DocumentLinks {
  topicPaths: ReadonlyMap<string, string>;
  sagePaths: ReadonlyMap<string, string>;
  /** By article id. */
  articlePaths: ReadonlyMap<string, string>;
}

export interface InlineContext {
  links: DocumentLinks;
  /** The [n] of each citation node. */
  citationNumbers: ReadonlyMap<ContentNode, number>;
  lineBreak: string;
}

/** From the outside in. Marks that aren't here are dropped. */
const DELIMITERS: Record<string, [open: string, close: string]> = {
  bold: ['**', '**'],
  italic: ['*', '*'],
  strike: ['~~', '~~'],
  underline: ['<u>', '</u>'],
};
const MARK_ORDER = Object.keys(DELIMITERS);
const SAFE_HREF = /^(?:https?:|mailto:)/i;

/** Escapes only what would be read as formatting, to keep quotes easy to copy. */
export function escapeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[\\`*_]/g, '\\$&')
    .replace(/~~/g, '\\~\\~')
    .replace(/<(?=[a-z/!?])/gi, '\\<')
    .replace(/\[(?=[[^])/g, '\\[')
    .replace(/\](?=\()/g, '\\]')
    .replace(/\^(?=b\d)/g, '\\^');
}

function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

function renderText(text: string, marks: ContentMark[]): string {
  const shown = marks.some(({ type }) => type === 'code') ? codeSpan(text) : escapeText(text);
  const href = marks.find(({ type }) => type === 'link')?.attrs?.href;
  if (typeof href !== 'string' || !SAFE_HREF.test(href)) return shown;
  return `[${shown}](<${href.replace(/[<>\s]/g, encodeURIComponent)}>)`;
}

function mention(path: string | undefined, label: unknown): string {
  const text = typeof label === 'string' ? label : '';
  return path ? wikiLink(path, text) : escapeText(text);
}

function renderAtom(node: ContentNode, { links, citationNumbers }: InlineContext): string {
  const { type, attrs = {} } = node;
  switch (type) {
    case 'topicMark':
      return mention(links.topicPaths.get(String(attrs.topicId)), attrs.topicText);
    case 'sageMark':
      return mention(links.sagePaths.get(String(attrs.sageId)), attrs.sageText);
    case 'referenceMark':
      return mention(links.articlePaths.get(String(attrs.articleId)), attrs.articleTitle);
    case 'sourceCitation':
      return `[^${citationNumbers.get(node)}]`;
    default:
      return '';
  }
}

/**
 * The text of one block. Neighbours that share a format share its delimiters,
 * and spaces stay outside of them: `** a**` would not be read as bold.
 */
export function renderInline(nodes: ContentNode[], context: InlineContext): string {
  let output = '';
  let open: string[] = [];

  const switchTo = (next: string[]) => {
    let shared = 0;
    while (shared < open.length && open[shared] === next[shared]) shared++;
    const closing = open.slice(shared).reverse();
    if (closing.length > 0) {
      const text = output.trimEnd();
      const space = output.slice(text.length);
      output = text + closing.map((mark) => DELIMITERS[mark][1]).join('') + space;
    }
    output += next
      .slice(shared)
      .map((mark) => DELIMITERS[mark][0])
      .join('');
    open = next;
  };

  for (const node of nodes) {
    // The stored JSON is checked for its nesting and size, not for its marks.
    const marks = Array.isArray(node.marks) ? node.marks.filter(Boolean) : [];
    const formats = MARK_ORDER.filter((name) => marks.some(({ type }) => type === name));

    if (node.type === 'hardBreak') {
      switchTo([]);
      output += context.lineBreak;
    } else if (node.type === 'text') {
      const text = typeof node.text === 'string' ? node.text : '';
      const start = text.length - text.trimStart().length;
      if (start === text.length) {
        output += text && ' ';
        continue;
      }
      if (start > 0) {
        const firstChange = open.findIndex((name, index) => formats[index] !== name);
        switchTo(firstChange === -1 ? open : open.slice(0, firstChange));
        output += ' ';
      }
      switchTo(formats);
      output += renderText(text.slice(start), marks);
    } else {
      switchTo(formats);
      output += renderAtom(node, context);
    }
  }
  switchTo([]);
  return output.trim();
}

/** The label of a citation, by range key, or the words that describe a missing source. */
export function renderFootnote(
  citation: ContentNode,
  number: number,
  labels: ReadonlyMap<string, string>,
): string {
  const range = readCitationRange(citation.attrs ?? {});
  if (!range) {
    const { missingText } = citation.attrs ?? {};
    const text = typeof missingText === 'string' ? missingText : '';
    return `[^${number}]: מקור חסר: ${escapeText(text)}`;
  }
  const key = rangeKey(range);
  const label = labels.get(key);
  return `[^${number}]: ${label ? `${escapeText(label)} (${key})` : key}`;
}
