'use client';

import { useMemo } from 'react';
import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import { splitToWords } from '@/lib/word-range';
import { api } from '@/ui/lib/api';
import type { SourceItem } from './use-sources';

export interface SourceText {
  source: SourceItem;
  /** Null until the text arrives. */
  words: string[] | null;
  failed: boolean;
}

function combine(results: Array<UseQueryResult<string[]>>) {
  return results.map(({ data, isError }) => ({ words: data ?? null, failed: isError }));
}

/** Loads the text of each source, once per visit, split to words. */
export function useSourceTexts(sources: SourceItem[]): SourceText[] {
  const results = useQueries({
    queries: sources.map(({ path }) => ({
      queryKey: ['source-text', path],
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const query = new URLSearchParams({ path });
        const { text } = await api<{ text: string }>(`/api/source-text?${query}`, { signal });
        return splitToWords(text);
      },
      staleTime: Infinity,
      retry: 1,
    })),
    combine,
  });
  return useMemo(
    () => sources.map((source, index) => ({ source, ...results[index] })),
    [sources, results],
  );
}
