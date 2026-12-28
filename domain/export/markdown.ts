import { numberCitations } from '../content/citation';
import type { ContentNode } from '../content/document';
import type { ImageStatus } from '../types';
import { numberBlocks } from './blocks';
import { renderFootnote, renderInline, type DocumentLinks, type InlineContext } from './inline';
import { renderTable } from './table';

export interface MarkdownOptions {
  links: DocumentLinks;
  /** The label of each cited range, by range key. */
  citationLabels: ReadonlyMap<string, string>;
  /** By image id. An image that isn't here is not shown. */
  imageStatuses: Readonly<Record<string, ImageStatus>>;
  /** The author sees the images of the document whatever their status is. */
  isAuthor: boolean;
  /** Turns the address of an image, which is relative to the site, to a full one. */
  siteUrl: string;
}

function collectCitations(node: ContentNode, found: ContentNode[] = []): ContentNode[] {
  if (node.type === 'sourceCitation') found.push(node);
  node.content?.forEach((child) => collectCitations(child, found));
  return found;
}

function indent(text: string, prefix: string): string {
  return text.replace(/\n(?!\n)/g, `\n${prefix}`);
}

/** Text at the start of a paragraph that would turn it into a list, a heading, a quote or a note. */
function escapeStart(text: string): string {
  return text
    .replace(/^(#{1,6} |[-+>]|={3,})/, '\\$1')
    .replace(/^(\d+)([.)])(?= |$)/, '$1\\$2')
    .replace(/^(\[\^\d+\]):/, '$1\\:');
}

/** Turns a stored document to Markdown. The way back is not supported. */
export function toMarkdown(document: ContentNode, options: MarkdownOptions): string {
  const citations = collectCitations(document);
  const numbers = numberCitations(citations.map(({ attrs }) => attrs ?? {}));
  const blockNumbers = numberBlocks(document);
  const inline: InlineContext = {
    links: options.links,
    citationNumbers: new Map(citations.map((citation, index) => [citation, numbers[index]])),
    lineBreak: '\\\n',
  };

  const renderImage = ({ attrs = {} }: ContentNode): string => {
    const status = options.imageStatuses[String(attrs.imageId)];
    if (status === undefined || typeof attrs.src !== 'string') return '';
    if (options.isAuthor || status === 'Approved')
      return `![תמונה](${options.siteUrl}${attrs.src})`;
    return status === 'PendingApproval' ? '*תמונה שממתינה לאישור הנהלה*' : '';
  };

  const renderList = (list: ContentNode, bullet: (index: number) => string): string =>
    (list.content ?? [])
      .map((item, index) => {
        const mark = `${bullet(index)} `;
        return mark + indent(renderBlocks(item.content), ' '.repeat(mark.length));
      })
      .join('\n');

  const renderBlock = (node: ContentNode): string => {
    const number = blockNumbers.get(node);
    const withNumber = (text: string, separator: string) =>
      text && number !== undefined ? `${text}${separator}^b${number}` : text;
    const { type, attrs = {}, content = [] } = node;

    switch (type) {
      case 'paragraph':
        return withNumber(escapeStart(renderInline(content, inline)), ' ');
      case 'heading': {
        const level = Math.min(6, Math.max(1, Number(attrs.level) || 1));
        const text = renderInline(content, { ...inline, lineBreak: ' ' });
        return text && withNumber(`${'#'.repeat(level)} ${text}`, ' ');
      }
      case 'bulletList':
        return renderList(node, () => '-');
      case 'orderedList': {
        const start = Number.isInteger(attrs.start) ? Number(attrs.start) : 1;
        return renderList(node, (index) => `${start + index}.`);
      }
      case 'blockquote':
        return renderBlocks(content).replace(/^/gm, '> ').replace(/ +$/gm, '');
      case 'codeBlock': {
        const code = content.map(({ text }) => (typeof text === 'string' ? text : '')).join('');
        const fence = '`'.repeat(
          Math.max(3, ...(code.match(/`+/g) ?? []).map((x) => x.length + 1)),
        );
        return code && withNumber(`${fence}\n${code}\n${fence}`, '\n\n');
      }
      case 'horizontalRule':
        return '---';
      case 'table':
        return withNumber(renderTable(node, inline, renderBlocks), '\n\n');
      case 'uploadedImage':
        return withNumber(renderImage(node), ' ');
      default:
        return renderBlocks(content);
    }
  };

  const renderBlocks = (nodes: ContentNode[] = []): string =>
    nodes.map(renderBlock).filter(Boolean).join('\n\n');

  const footnotes = new Map<number, string>();
  citations.forEach((citation, index) => {
    const number = numbers[index];
    if (!footnotes.has(number)) {
      footnotes.set(number, renderFootnote(citation, number, options.citationLabels));
    }
  });
  const parts = [renderBlock(document), [...footnotes.values()].join('\n')].filter(Boolean);
  return parts.length > 0 ? `${parts.join('\n\n')}\n` : '';
}
