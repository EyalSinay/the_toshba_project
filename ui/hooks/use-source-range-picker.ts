'use client';

import { useMemo, useState } from 'react';
import type { CitationRange } from '@/domain/content/citation';
import type { Source } from '@/domain/source/catalog';
import { useSourceRange } from './use-sources';

/** Whether a range that starts at `start` can end at `source`. */
export function canEndRange(start: Source, source: Source): boolean {
  return source.bookIndex === start.bookIndex && source.sourceIndex >= start.sourceIndex;
}

/**
 * Picks a start source, optionally an end source, and then words.
 * - Picking the start again clears it.
 * - A source that can't be the end becomes the new start.
 * - Once there is an end, the next pick starts over.
 */
export function useSourceRangePicker() {
  const [start, setStart] = useState<Source | null>(null);
  const [end, setEnd] = useState<Source | null>(null);
  const [range, setRange] = useState<CitationRange | null>(null);

  const between = useSourceRange(
    start &&
      end && {
        bookIndex: start.bookIndex,
        startSourceIndex: start.sourceIndex,
        endSourceIndex: end.sourceIndex,
      },
  );
  // One source is already here; only a longer range has to be loaded.
  const single = useMemo(() => (start ? [start] : []), [start]);
  const picked = end ? between.sources : single;

  function pick(source: Source) {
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

  return { start, end, picked, pickedFailed: between.isError, pick, reset, range, setRange };
}
