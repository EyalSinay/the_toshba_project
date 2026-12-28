'use client';

import { useCallback, useMemo } from 'react';
import {
  keepPreviousData,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { citedSourceIds } from '@/domain/content/snapshot';
import type { ContentNode } from '@/domain/content/document';
import type { Source, SourceRange } from '@/domain/source/catalog';
import { api, ApiRequestError } from '@/ui/lib/api';
import { useDebouncedValue } from './use-debounced-value';

const NO_SOURCES: Source[] = [];

/** Searches the catalog as the user types. `browse` shows its first sources while nothing is typed. */
export function useSourceSearch(input: string, { browse = false } = {}) {
  const trimmed = input.trim();
  const term = useDebouncedValue(trimmed, 200);
  const { data, isFetching, isError } = useQuery({
    queryKey: ['source-search', term],
    queryFn: ({ signal }) =>
      api<Source[]>(`/api/sources?${new URLSearchParams({ search: term })}`, { signal }),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    enabled: browse || term !== '',
  });
  return {
    results: (browse || trimmed) && data ? data : NO_SOURCES,
    /** The results shown don't match what is typed yet. */
    searching: (browse || trimmed !== '') && (trimmed !== term || isFetching),
    failed: isError,
  };
}

/** The sources of a range, in reading order. Without a range nothing is loaded. */
export function useSourceRange(range: SourceRange | null) {
  const { bookIndex, startSourceIndex, endSourceIndex } = range ?? {};
  const { data, isError } = useQuery({
    queryKey: ['source-range', bookIndex, startSourceIndex, endSourceIndex],
    queryFn: ({ signal }) => {
      const query = new URLSearchParams({
        bookIndex: String(bookIndex),
        startSourceIndex: String(startSourceIndex),
        endSourceIndex: String(endSourceIndex),
      });
      return api<Source[]>(`/api/sources/range?${query}`, { signal });
    },
    staleTime: Infinity,
    enabled: range !== null,
  });
  return { sources: data ?? NO_SOURCES, isReady: data !== undefined, isError };
}

const SOURCE_KEY = 'source';

/** Null for a source that is no longer in the catalog. */
async function loadSource(id: string, signal: AbortSignal): Promise<Source | null> {
  try {
    return await api<Source>(`/api/sources/${encodeURIComponent(id)}`, { signal });
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}

function combine(results: Array<UseQueryResult<Source | null>>) {
  return results.map(({ data, isError }) => ({ source: data, failed: isError }));
}

/**
 * The sources at the ends of every range the document cites. `known` holds
 * those that came with the page; one that was added since is loaded by itself.
 */
export function useCitedSources(content: ContentNode, known: Source[]) {
  const queryClient = useQueryClient();
  const knownById = useMemo(() => new Map(known.map((source) => [source.id, source])), [known]);
  const results = useQueries({
    queries: citedSourceIds(content).map((id) => ({
      queryKey: [SOURCE_KEY, id],
      queryFn: ({ signal }: { signal: AbortSignal }) => loadSource(id, signal),
      initialData: knownById.get(id),
      staleTime: Infinity,
    })),
    combine,
  });
  const byId = useMemo(
    () => new Map(results.flatMap(({ source }) => (source ? [[source.id, source] as const] : []))),
    [results],
  );
  const reload = useCallback(
    () =>
      queryClient.refetchQueries({
        queryKey: [SOURCE_KEY],
        predicate: ({ state }) => state.status === 'error',
      }),
    [queryClient],
  );
  return {
    byId,
    isReady: results.every(({ source }) => source !== undefined),
    isError: results.some(({ failed }) => failed),
    reload,
  };
}

/** Keeps sources the user has picked, so that citing them loads nothing. */
export function useRememberSources() {
  const queryClient = useQueryClient();
  return (sources: Source[]) => {
    for (const source of sources) queryClient.setQueryData([SOURCE_KEY, source.id], source);
  };
}
