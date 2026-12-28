import type { SourceEntry } from '@/domain/content/snapshot';

type SourcePosition = Pick<SourceEntry, 'bookIndex' | 'startSourceIndex'>;

function isBefore(a: SourcePosition, b: SourcePosition): boolean {
  if (a.bookIndex !== b.bookIndex) return a.bookIndex < b.bookIndex;
  return a.startSourceIndex < b.startSourceIndex;
}

/**
 * The position of the first cited source, by book and then by the start of the
 * range. It is copied to the Article, where the /articles list sorts by it.
 * Both fields are null when nothing is cited.
 */
export function extractMinBookAndSourceIndex(sources: SourcePosition[]): {
  minBookIndex: number | null;
  minStartSourceIndex: number | null;
} {
  let first: SourcePosition | null = null;
  for (const source of sources) {
    if (!first || isBefore(source, first)) first = source;
  }
  return {
    minBookIndex: first?.bookIndex ?? null,
    minStartSourceIndex: first?.startSourceIndex ?? null,
  };
}
