'use client';

import { useMemo, useState } from 'react';
import type { CitationRange } from '@/domain/content/citation';
import { sourcesInRange, type SourceItem } from './use-sources';

/** Whether a range that starts at `start` can end at `source`. */
export function canEndRange(start: SourceItem, source: SourceItem): boolean {
  return source.bookIndex === start.bookIndex && source.sourceIndex >= start.sourceIndex;
}

/**
 * Picks a start source, optionally an end source, and then words.
 * - Picking the start again clears it.
 * - A source that can't be the end becomes the new start.
 * - Once there is an end, the next pick starts over.
 */
export function useSourceRangePicker(sources: SourceItem[]) {
  const [start, setStart] = useState<SourceItem | null>(null);
  const [end, setEnd] = useState<SourceItem | null>(null);
  const [range, setRange] = useState<CitationRange | null>(null);

  const picked = useMemo(
    () =>
      start
        ? sourcesInRange(sources, {
            bookIndex: start.bookIndex,
            startSourceIndex: start.sourceIndex,
            endSourceIndex: (end ?? start).sourceIndex,
          })
        : [],
    [sources, start, end],
  );

  function pick(source: SourceItem) {
    setRange(null);
    if (start && !end && source.id !== start.id && canEndRange(start, source)) {
      setEnd(source);
      return;
    }
    setStart(source.id === start?.id && !end ? null : source);
    setEnd(null);
  }

  function reset() {
    setStart(null);
    setEnd(null);
    setRange(null);
  }

  return { start, end, picked, pick, reset, range, setRange };
}
