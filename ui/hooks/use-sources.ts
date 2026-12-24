'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/ui/lib/api';

export interface SourceItem {
  id: string;
  book: string;
  label: string;
  path: string;
  bookIndex: number;
  sourceIndex: number;
}

const NO_SOURCES: SourceItem[] = [];

/** The whole catalog, loaded once per visit. */
export function useSources({ enabled = true } = {}) {
  const { data, isError, refetch } = useQuery({
    queryKey: ['sources'],
    queryFn: ({ signal }) => api<SourceItem[]>('/api/sources', { signal }),
    staleTime: Infinity,
    gcTime: Infinity,
    enabled,
  });
  const sources = data ?? NO_SOURCES;
  const byId = useMemo(() => new Map(sources.map((source) => [source.id, source])), [sources]);
  return { sources, byId, isReady: data !== undefined, isError, refetch };
}

/** The sources from one index to another within a book, in reading order. */
export function sourcesInRange(
  sources: SourceItem[],
  range: { bookIndex: number; startSourceIndex: number; endSourceIndex: number },
): SourceItem[] {
  return sources
    .filter(
      (source) =>
        source.bookIndex === range.bookIndex &&
        source.sourceIndex >= range.startSourceIndex &&
        source.sourceIndex <= range.endSourceIndex,
    )
    .sort((a, b) => a.sourceIndex - b.sourceIndex);
}
