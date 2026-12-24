import { normalizeHebrewPunctuation } from '@/lib/hebrew-punctuation';
import type { SourceItem } from '@/ui/hooks/use-sources';

/** The first sources, in catalog order, whose label or book matches. */
export function searchSources(sources: SourceItem[], input: string, limit = 50): SourceItem[] {
  const term = normalizeHebrewPunctuation(input.trim().toLowerCase());
  if (!term) return sources.slice(0, limit);
  const matches: SourceItem[] = [];
  for (const source of sources) {
    const text = normalizeHebrewPunctuation(`${source.label}\n${source.book}`.toLowerCase());
    if (text.includes(term)) matches.push(source);
    if (matches.length === limit) break;
  }
  return matches;
}
