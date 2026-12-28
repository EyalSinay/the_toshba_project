import type { ContentNode } from '../content/document';
import { renderInline, type InlineContext } from './inline';

const span = (cell: ContentNode, name: 'colspan' | 'rowspan') => {
  const value = cell.attrs?.[name];
  return typeof value === 'number' && Number.isInteger(value) && value > 1 ? value : 1;
};

/** Markdown tables have no merged cells, and a cell holds a line of text only. */
function fitsMarkdown(rows: ContentNode[][]): boolean {
  return rows.every(
    (cells) =>
      cells.length === rows[0].length &&
      cells.every(
        (cell) =>
          span(cell, 'colspan') === 1 &&
          span(cell, 'rowspan') === 1 &&
          (cell.content ?? []).every(({ type }) => type === 'paragraph'),
      ),
  );
}

export function renderTable(
  table: ContentNode,
  inline: InlineContext,
  renderBlocks: (nodes: ContentNode[] | undefined) => string,
): string {
  const rows = (table.content ?? []).map((row) => row.content ?? []);
  if (!rows[0]?.length) return '';

  if (!fitsMarkdown(rows)) {
    const renderCell = (cell: ContentNode) => {
      const tag = cell.type === 'tableHeader' ? 'th' : 'td';
      const spans = (['colspan', 'rowspan'] as const)
        .filter((name) => span(cell, name) > 1)
        .map((name) => ` ${name}="${span(cell, name)}"`);
      // Between empty lines, the content of an HTML tag is read as Markdown.
      return `<${tag}${spans.join('')}>\n\n${renderBlocks(cell.content)}\n\n</${tag}>`;
    };
    const body = rows.map((cells) => `<tr>\n${cells.map(renderCell).join('\n')}\n</tr>`);
    return `<table>\n${body.join('\n')}\n</table>`;
  }

  const lines = rows.map((cells) =>
    cells.map((cell) =>
      (cell.content ?? [])
        .map(({ content }) => renderInline(content ?? [], { ...inline, lineBreak: '<br>' }))
        .join('<br>')
        .replace(/\|/g, '\\|'),
    ),
  );
  // The first row of a Markdown table is always its header.
  const hasHeader = rows[0].every(({ type }) => type === 'tableHeader');
  const header = hasHeader ? lines.shift()! : rows[0].map(() => '');
  return [header, header.map(() => '---'), ...lines]
    .map((cells) => `| ${cells.join(' | ')} |`)
    .join('\n');
}
