import type { JsonObject } from '@/domain/json';

/**
 * A cited stretch of text: from a word in one source to a word in the same or
 * a later source of the same book. Word indexes are 0-based, into the source's
 * text split on single spaces.
 */
export interface CitationRange {
  bookIndex: number;
  startSourceId: string;
  startSourceIndex: number;
  startWordIndex: number;
  endSourceId: string;
  endSourceIndex: number;
  endWordIndex: number;
}

type RangeEnds = Pick<
  CitationRange,
  'startSourceId' | 'startWordIndex' | 'endSourceId' | 'endWordIndex'
>;

/** Identifies a range. Two citations of the same range share one [n]. */
export function rangeKey(range: RangeEnds): string {
  return `${range.startSourceId}:${range.startWordIndex}-${range.endSourceId}:${range.endWordIndex}`;
}

/** Drops whatever else the object holds. */
export function toCitationRange(range: CitationRange): CitationRange {
  return {
    bookIndex: range.bookIndex,
    startSourceId: range.startSourceId,
    startSourceIndex: range.startSourceIndex,
    startWordIndex: range.startWordIndex,
    endSourceId: range.endSourceId,
    endSourceIndex: range.endSourceIndex,
    endWordIndex: range.endWordIndex,
  };
}

/** Reads the range off a citation node, or null for a missing source. */
export function readCitationRange(attrs: JsonObject): CitationRange | null {
  const { bookIndex, startSourceId, startSourceIndex, startWordIndex } = attrs;
  const { missingText, endSourceId, endSourceIndex, endWordIndex } = attrs;
  if (
    missingText ||
    typeof bookIndex !== 'number' ||
    typeof startSourceId !== 'string' ||
    typeof startSourceIndex !== 'number' ||
    typeof startWordIndex !== 'number' ||
    typeof endSourceId !== 'string' ||
    typeof endSourceIndex !== 'number' ||
    typeof endWordIndex !== 'number'
  ) {
    return null;
  }
  return {
    bookIndex,
    startSourceId,
    startSourceIndex,
    startWordIndex,
    endSourceId,
    endSourceIndex,
    endWordIndex,
  };
}

export function rangeIncludesWord(
  range: Omit<CitationRange, 'bookIndex' | 'startSourceId' | 'endSourceId'>,
  sourceIndex: number,
  wordIndex: number,
): boolean {
  if (sourceIndex < range.startSourceIndex || sourceIndex > range.endSourceIndex) return false;
  if (sourceIndex === range.startSourceIndex && wordIndex < range.startWordIndex) return false;
  return sourceIndex !== range.endSourceIndex || wordIndex <= range.endWordIndex;
}

/**
 * The [n] of each citation, given their attributes in document order. A
 * repeated range keeps its first number; a missing source always gets its own.
 */
export function numberCitations(citations: JsonObject[]): number[] {
  const numberByKey = new Map<string, number>();
  let last = 0;
  return citations.map((attrs) => {
    const range = readCitationRange(attrs);
    if (!range) return ++last;
    const key = rangeKey(range);
    const known = numberByKey.get(key);
    if (known !== undefined) return known;
    numberByKey.set(key, ++last);
    return last;
  });
}
