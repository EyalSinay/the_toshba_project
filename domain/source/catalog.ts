import { normalizeHebrewPunctuation } from '@/lib/hebrew-punctuation';

export interface Source {
  id: string;
  book: string;
  label: string;
  /** Sefaria API path. */
  path: string;
  /** The same for every source of a book. Sources are ordered by it, then by `sourceIndex`. */
  bookIndex: number;
  /** 0-based position within the book. */
  sourceIndex: number;
}

export interface SourceRange {
  bookIndex: number;
  startSourceIndex: number;
  endSourceIndex: number;
}

export interface SourceCatalog {
  byId: ReadonlyMap<string, Source>;
  paths: ReadonlySet<string>;
  /** The first sources, in catalog order, whose label or book holds the text. */
  search(input: string, limit: number): Source[];
  /** The sources from one index to another within a book, in reading order. */
  inRange(range: SourceRange): Source[];
}

function searchable(text: string): string {
  return normalizeHebrewPunctuation(text.toLowerCase());
}

/** Prepares the lookups once, since the catalog holds tens of thousands of sources. */
export function createSourceCatalog(sources: Source[]): SourceCatalog {
  const texts = sources.map(({ label, book }) => searchable(`${label}\n${book}`));
  const byBook = new Map<number, Source[]>();
  for (const source of sources) {
    const book = byBook.get(source.bookIndex);
    if (book) book.push(source);
    else byBook.set(source.bookIndex, [source]);
  }

  return {
    byId: new Map(sources.map((source) => [source.id, source])),
    paths: new Set(sources.map(({ path }) => path)),
    search(input, limit) {
      const term = searchable(input.trim());
      const matches: Source[] = [];
      for (let index = 0; index < sources.length && matches.length < limit; index++) {
        if (texts[index].includes(term)) matches.push(sources[index]);
      }
      return matches;
    },
    inRange({ bookIndex, startSourceIndex, endSourceIndex }) {
      return (byBook.get(bookIndex) ?? [])
        .filter(
          ({ sourceIndex }) => sourceIndex >= startSourceIndex && sourceIndex <= endSourceIndex,
        )
        .sort((a, b) => a.sourceIndex - b.sourceIndex);
    },
  };
}
