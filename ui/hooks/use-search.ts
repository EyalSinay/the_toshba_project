'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/ui/lib/api';
import { useDebouncedValue } from './use-debounced-value';

export type SearchKind = 'topics' | 'sages' | 'articles';

export interface SearchResult {
  id: string;
  text: string;
  /** Articles only. */
  slug?: string;
}

const LIMIT = '20';

async function search(kind: SearchKind, term: string, signal: AbortSignal) {
  const query = new URLSearchParams({ search: term, limit: LIMIT });
  if (kind !== 'articles') return api<SearchResult[]>(`/api/${kind}?${query}`, { signal });
  const { items } = await api<{ items: Array<{ id: string; title: string; slug: string }> }>(
    `/api/articles?${query}`,
    { signal },
  );
  return items.map(({ id, title, slug }) => ({ id, slug, text: title }));
}

const NO_RESULTS: SearchResult[] = [];

/** Searches as the user types. */
export function useSearch(kind: SearchKind, input: string) {
  const trimmed = input.trim();
  const term = useDebouncedValue(trimmed, 200);
  const { data, isFetching, isError } = useQuery({
    queryKey: ['search', kind, term],
    queryFn: ({ signal }) => search(kind, term, signal),
    enabled: term !== '',
    placeholderData: keepPreviousData,
  });
  return {
    results: trimmed && data ? data : NO_RESULTS,
    /** The results shown don't match what is typed yet. */
    searching: trimmed !== '' && (trimmed !== term || isFetching),
    failed: isError,
  };
}
