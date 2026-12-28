import type { ContentNode } from '../content/document';

const NUMBERED = new Set(['paragraph', 'heading', 'codeBlock', 'table', 'uploadedImage']);

function isEmptyText({ type, content }: ContentNode): boolean {
  return type !== 'table' && type !== 'uploadedImage' && !content?.length;
}

/**
 * The number of each block, in reading order. Suggestions point at blocks by
 * it, so it depends on the document alone and not on who reads it. A paragraph
 * inside a list or a quote is a block of its own; a table is a single block.
 */
export function numberBlocks(document: ContentNode): Map<ContentNode, number> {
  const numbers = new Map<ContentNode, number>();
  const visit = (node: ContentNode) => {
    if (NUMBERED.has(node.type ?? '')) {
      if (!isEmptyText(node)) numbers.set(node, numbers.size + 1);
      return;
    }
    node.content?.forEach(visit);
  };
  visit(document);
  return numbers;
}
