/**
 * Helpers that derive denormalized Article-level fields from a snapshot's
 * sourcesSnapshot JSON. Kept pure / framework-free so callers in the
 * application layer can use them inside transactions.
 */

interface MaybeSourceEntry {
  bookIndex?: number;
  startSourceIndex?: number;
}

/**
 * Computes the (minBookIndex, minStartSourceIndex) tuple denormalized onto
 * Article for the /articles list's "מקורות" sort column. The composite
 * ordering is (minBookIndex ASC, minStartSourceIndex ASC) — first by book,
 * then by the start of the earliest range in that book.
 *
 * Returns both fields null when the snapshot has no usable range entries.
 */
export function extractMinBookAndSourceIndex(sourcesSnapshot: unknown): {
  minBookIndex: number | null;
  minStartSourceIndex: number | null;
} {
  if (!Array.isArray(sourcesSnapshot)) {
    return { minBookIndex: null, minStartSourceIndex: null };
  }
  let minBook: number | null = null;
  let minStart: number | null = null;
  for (const raw of sourcesSnapshot) {
    if (!raw || typeof raw !== 'object') continue;
    const e = raw as MaybeSourceEntry;
    if (typeof e.bookIndex !== 'number') continue;
    if (typeof e.startSourceIndex !== 'number') continue;
    if (minBook === null || e.bookIndex < minBook) {
      minBook = e.bookIndex;
      minStart = e.startSourceIndex;
    } else if (e.bookIndex === minBook && e.startSourceIndex < (minStart ?? Infinity)) {
      minStart = e.startSourceIndex;
    }
  }
  return { minBookIndex: minBook, minStartSourceIndex: minStart };
}
