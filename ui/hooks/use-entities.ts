'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { TagEntry } from '@/domain/content/snapshot';
import { api } from '@/ui/lib/api';
import { useDebouncedValue } from './use-debounced-value';

export type EntityKind = 'topics' | 'sages';

/** Topics or sages that match, or the first ones when nothing is typed. */
export function useEntities(kind: EntityKind, input: string) {
  const search = useDebouncedValue(input.trim(), 200);
  return useQuery({
    queryKey: ['entities', kind, search],
    queryFn: ({ signal }) =>
      api<TagEntry[]>(`/api/${kind}?${new URLSearchParams({ search })}`, { signal }),
    placeholderData: keepPreviousData,
  });
}
