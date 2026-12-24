'use client';

import { useMemo, useState } from 'react';
import { useBooksList } from '@/ui/hooks/use-books-list';
import { useSources } from '@/ui/hooks/use-sources';
import { normalizeHebrewPunctuation } from '@/lib/hebrew-punctuation';
import type { TagRef } from '@/domain/articles-list/view-config';
import { FilterPopoverShell } from './filter-popover-shell';

interface Props {
  selectedBooks: string[];
  selectedSources: TagRef[];
  open: boolean;
  onClose: () => void;
  onChange: (next: { books: string[]; sources: TagRef[] }) => void;
}

/**
 * Sources-column filter popover with two stacked sections:
 *
 *   ┌─ ספר ──────────────────────────────────────┐
 *   │ search box | סמן הכל | נקה                │
 *   │ ☐ בראשית   ☐ שמות   ☐ ויקרא ...            │
 *   ├─ מקור ספציפי ───────────────────────────────┤
 *   │ chips for selected sources                  │
 *   │ search box (typeahead over the sources       │
 *   │   cache)                                     │
 *   │ ↪ matching sources, click to add             │
 *   └────────────────────────────────────────────┘
 *
 * AND semantics across sections (article must match books AND specific
 * sources); OR semantics within each section.
 */
export function BookFilterPopover({
  selectedBooks,
  selectedSources,
  open,
  onClose,
  onChange,
}: Props) {
  const books = useBooksList();
  const [bookSearch, setBookSearch] = useState('');
  const [sourceSearch, setSourceSearch] = useState('');

  // Only meaningfully fetches once per page lifetime (module-level cache
  // inside useSources). The first open of the popover triggers the load.
  const sources = useSources();

  const filteredBooks = useMemo(() => {
    const term = bookSearch.trim();
    if (!term) return books;
    return books.filter((b) => b.includes(term));
  }, [books, bookSearch]);

  const filteredSources = useMemo(() => {
    const term = normalizeHebrewPunctuation(sourceSearch.trim().toLowerCase());
    if (!term) return [];
    const selectedIds = new Set(selectedSources.map((s) => s.id));
    const out: { id: string; label: string }[] = [];
    for (const s of sources) {
      if (selectedIds.has(s.id)) continue;
      const label = normalizeHebrewPunctuation(s.label.toLowerCase());
      if (label.includes(term)) {
        out.push({ id: s.id, label: s.label });
        if (out.length >= 50) break;
      }
    }
    return out;
  }, [sources, sourceSearch, selectedSources]);

  function toggleBook(book: string) {
    if (selectedBooks.includes(book)) {
      onChange({
        books: selectedBooks.filter((b) => b !== book),
        sources: selectedSources,
      });
    } else {
      onChange({ books: [...selectedBooks, book], sources: selectedSources });
    }
  }

  function addSource(s: { id: string; label: string }) {
    onChange({
      books: selectedBooks,
      sources: [...selectedSources, { id: s.id, text: s.label }],
    });
    setSourceSearch('');
  }

  function removeSource(id: string) {
    onChange({
      books: selectedBooks,
      sources: selectedSources.filter((s) => s.id !== id),
    });
  }

  return (
    <FilterPopoverShell open={open} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {/* — ספר — */}
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-semibold text-gray-500">ספר</p>
          <input
            type="text"
            className="rounded border border-gray-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="חפש ספר..."
            value={bookSearch}
            onChange={(e) => setBookSearch(e.target.value)}
          />
          <div className="flex justify-between text-xs">
            <button
              type="button"
              className="text-blue-600 hover:underline"
              onClick={() =>
                onChange({ books: filteredBooks, sources: selectedSources })
              }
            >
              סמן הכל
            </button>
            <button
              type="button"
              className="text-gray-600 hover:underline"
              onClick={() => onChange({ books: [], sources: selectedSources })}
            >
              נקה
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto rounded border border-gray-100">
            {filteredBooks.length === 0 ? (
              <p className="px-2 py-3 text-xs text-gray-500">אין ספרים</p>
            ) : (
              <ul className="divide-y divide-gray-100 text-sm">
                {filteredBooks.map((book) => (
                  <li key={book}>
                    <label className="flex w-full cursor-pointer items-center gap-2 px-2 py-1.5 hover:bg-gray-50">
                      <input
                        type="checkbox"
                        checked={selectedBooks.includes(book)}
                        onChange={() => toggleBook(book)}
                      />
                      <span>{book}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="border-t border-gray-100" />

        {/* — מקור ספציפי — */}
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-semibold text-gray-500">מקור ספציפי</p>

          {selectedSources.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {selectedSources.map((s) => (
                <span
                  key={s.id}
                  className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800"
                >
                  {s.text}
                  <button
                    type="button"
                    className="text-amber-600 hover:text-red-600"
                    onClick={() => removeSource(s.id)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <input
            type="text"
            className="rounded border border-gray-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="חפש מקור (לדוגמה: בראשית א׳:א׳)..."
            value={sourceSearch}
            onChange={(e) => setSourceSearch(e.target.value)}
          />

          {sourceSearch.trim() && (
            <div className="max-h-40 overflow-y-auto rounded border border-gray-100">
              {filteredSources.length === 0 ? (
                <p className="px-2 py-3 text-xs text-gray-500">לא נמצאו מקורות</p>
              ) : (
                <ul className="divide-y divide-gray-100 text-sm">
                  {filteredSources.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="w-full px-2 py-1.5 text-right hover:bg-amber-50"
                        onClick={() => addSource(s)}
                      >
                        {s.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </FilterPopoverShell>
  );
}
