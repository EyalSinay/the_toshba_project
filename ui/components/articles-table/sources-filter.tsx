'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { TagRef } from '@/domain/articles-list/view-config';
import { normalizeHebrewPunctuation } from '@/lib/hebrew-punctuation';
import { ErrorText } from '@/ui/components/error-text';
import { useSources } from '@/ui/hooks/use-sources';
import { api } from '@/ui/lib/api';
import { searchSources } from '@/ui/lib/search-sources';
import { CheckboxList } from './tags-filter';

interface SourcesFilterProps {
  books: string[];
  sources: TagRef[];
  onChange: (changes: { books?: string[]; sources?: TagRef[] }) => void;
}

/**
 * Shows articles that cite any of the chosen books, and that also cite any of
 * the chosen sources, on its own or as part of a range.
 */
export function SourcesFilter({ books, sources, onChange }: SourcesFilterProps) {
  return (
    <div className="space-y-4">
      <BooksSection selected={books} onChange={(next) => onChange({ books: next })} />
      <SourceSection selected={sources} onChange={(next) => onChange({ sources: next })} />
    </div>
  );
}

interface SectionProps<T> {
  selected: T[];
  onChange: (selected: T[]) => void;
}

function BooksSection({ selected, onChange }: SectionProps<string>) {
  const [input, setInput] = useState('');
  const {
    data: books = [],
    isPending,
    isError,
  } = useQuery({
    queryKey: ['books'],
    queryFn: ({ signal }) => api<string[]>('/api/sources/books', { signal }),
    staleTime: Infinity,
  });
  const term = normalizeHebrewPunctuation(input.trim());
  const shown = books.filter((book) => normalizeHebrewPunctuation(book).includes(term));

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold text-gray-600">ספר</h3>
      <input
        type="search"
        className="field"
        aria-label="חיפוש ספר"
        placeholder="חיפוש ספר"
        value={input}
        onChange={(event) => setInput(event.target.value)}
      />
      <CheckboxList
        options={shown.map((book) => ({ id: book, text: book, checked: selected.includes(book) }))}
        onToggle={(book) =>
          onChange(
            selected.includes(book)
              ? selected.filter((other) => other !== book)
              : [...selected, book],
          )
        }
        emptyText={isPending ? 'טוען…' : 'לא נמצאו ספרים'}
      />
      {isError && <ErrorText>רשימת הספרים לא נטענה</ErrorText>}
      <div className="flex justify-between text-xs">
        <button
          type="button"
          className="link"
          onClick={() => onChange([...new Set([...selected, ...shown])])}
          disabled={shown.length === 0}
        >
          סימון הכול
        </button>
        <button
          type="button"
          className="link"
          onClick={() => onChange([])}
          disabled={selected.length === 0}
        >
          ניקוי הבחירה
        </button>
      </div>
    </section>
  );
}

function SourceSection({ selected, onChange }: SectionProps<TagRef>) {
  const [input, setInput] = useState('');
  const { sources, isError } = useSources();
  const matches = useMemo(
    () => (input.trim() ? searchSources(sources, input) : []),
    [sources, input],
  );
  const selectedIds = new Set(selected.map(({ id }) => id));

  return (
    <section className="space-y-2 border-t border-gray-200 pt-3">
      <h3 className="text-xs font-semibold text-gray-600">מקור מסוים</h3>
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {selected.map(({ id, text }) => (
            <li key={id} className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
              {text}
              <button
                type="button"
                className="ms-1 hover:text-red-700"
                aria-label={`הסרת ${text}`}
                onClick={() => onChange(selected.filter((other) => other.id !== id))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="search"
        className="field"
        aria-label="חיפוש מקור"
        placeholder="לדוגמה: בראשית א׳:א׳"
        value={input}
        onChange={(event) => setInput(event.target.value)}
      />
      {isError && <ErrorText>רשימת המקורות לא נטענה</ErrorText>}
      {matches.length > 0 && (
        <ul className="max-h-44 overflow-y-auto rounded-md border border-gray-200 text-sm">
          {matches
            .filter(({ id }) => !selectedIds.has(id))
            .map(({ id, label }) => (
              <li key={id}>
                <button
                  type="button"
                  className="w-full px-2 py-1.5 text-start hover:bg-gray-50"
                  onClick={() => {
                    onChange([...selected, { id, text: label }]);
                    setInput('');
                  }}
                >
                  {label}
                </button>
              </li>
            ))}
        </ul>
      )}
      {input.trim() && matches.length === 0 && !isError && (
        <p className="text-xs text-gray-600">לא נמצאו מקורות</p>
      )}
    </section>
  );
}
