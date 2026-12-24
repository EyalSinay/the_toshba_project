'use client';

import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/ui/lib/api';

interface ListPage<T> {
  items: T[];
  nextCursor: string | null;
}

interface InfiniteListOptions {
  url: string;
  queryKey: string[];
  params?: Record<string, string>;
  /** How long a loaded list is shown again without asking the server. */
  staleTime?: number;
}

/** Loads a paged list. New params start over, keeping the old rows until then. */
export function useInfiniteList<T>({ url, queryKey, params = {}, staleTime }: InfiniteListOptions) {
  const query = useInfiniteQuery({
    queryKey: [...queryKey, params],
    queryFn: ({ pageParam, signal }) => {
      const search = new URLSearchParams(params);
      if (pageParam) search.set('cursor', pageParam);
      return api<ListPage<T>>(`${url}?${search}`, { signal });
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    placeholderData: keepPreviousData,
    ...(staleTime !== undefined ? { staleTime } : {}),
  });

  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    isLoading: query.isPending,
    /** The list itself; a next page that failed leaves what is already shown. */
    isError: query.isError && !query.isFetchNextPageError,
    isNextPageError: query.isFetchNextPageError,
    isStale: query.isPlaceholderData,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  };
}
