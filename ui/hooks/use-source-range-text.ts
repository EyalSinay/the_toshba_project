'use client';

import { useState, useEffect, useRef } from 'react';
import type { DbSourceItem } from './use-sources';

// Shared module-level cache (same shape as use-source-text.ts). Keyed by
// the Sefaria path so single-source and range loaders never re-fetch.
const cache = new Map<string, string>();

interface RangeTextEntry {
  source: DbSourceItem;
  text: string | null; // null while loading or on error
}

/**
 * Fetches the Hebrew text of every source in `sources` (via the toshba
 * /api/source-text proxy → Sefaria) and exposes them in order. A
 * configurable debounce delays the kickoff so rapid picker changes don't
 * trigger overlapping fetches. Stale fetches are dropped on cleanup.
 *
 * Returns:
 *   - entries  — same order as the input `sources`. `text` is null while
 *                that particular source is still loading.
 *   - loading  — true while ANY source in the current batch hasn't
 *                resolved yet.
 */
export function useSourceRangeText(
  sources: DbSourceItem[],
  debounceMs = 300,
): { entries: RangeTextEntry[]; loading: boolean } {
  const [entries, setEntries] = useState<RangeTextEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const tokenRef = useRef(0);

  // Stable cache key for the input. Path order encodes the range.
  const key = sources.map((s) => s.id).join('|');

  useEffect(() => {
    tokenRef.current += 1;
    const myToken = tokenRef.current;

    if (sources.length === 0) {
      setEntries([]);
      setLoading(false);
      return;
    }

    // Seed with cached texts immediately so the viewer can render what's
    // already known; missing ones stay null until fetched.
    const seeded: RangeTextEntry[] = sources.map((source) => ({
      source,
      text: cache.get(source.path) ?? null,
    }));
    setEntries(seeded);

    if (seeded.every((e) => e.text !== null)) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const timer = setTimeout(() => {
      if (tokenRef.current !== myToken) return;
      const promises = sources.map(async (source, idx) => {
        if (cache.has(source.path)) return { idx, text: cache.get(source.path)! };
        try {
          const res = await fetch(
            `/api/source-text?path=${encodeURIComponent(source.path)}`,
          );
          const json = await res.json();
          const text = json?.data?.text ?? '';
          cache.set(source.path, text);
          return { idx, text };
        } catch {
          return { idx, text: '' };
        }
      });

      Promise.all(promises).then((results) => {
        if (tokenRef.current !== myToken) return;
        setEntries((prev) => {
          const next = prev.slice();
          for (const r of results) {
            if (next[r.idx]) next[r.idx] = { source: next[r.idx].source, text: r.text };
          }
          return next;
        });
        setLoading(false);
      });
    }, debounceMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, debounceMs]);

  return { entries, loading };
}
