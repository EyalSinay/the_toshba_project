'use client';

import { useState } from 'react';
import type { TagRef } from '@/domain/articles-list/view-config';
import { ErrorText } from '@/ui/components/error-text';
import { useEntities, type EntityKind } from '@/ui/hooks/use-entities';

const SEARCH_LABELS: Record<EntityKind, string> = { topics: 'חיפוש נושא', sages: 'חיפוש חכם' };

interface TagsFilterProps {
  kind: EntityKind;
  selected: TagRef[];
  onChange: (selected: TagRef[]) => void;
}

/** Shows articles that mention any of the chosen topics or sages. */
export function TagsFilter({ kind, selected, onChange }: TagsFilterProps) {
  const [input, setInput] = useState('');
  const { data = [], isPending, isError } = useEntities(kind, input);
  const selectedIds = new Set(selected.map(({ id }) => id));
  // The chosen ones stay on top whatever is searched for.
  const options = [...selected, ...data.filter(({ id }) => !selectedIds.has(id))];

  return (
    <div className="space-y-2">
      <input
        type="search"
        className="field"
        aria-label={SEARCH_LABELS[kind]}
        placeholder={SEARCH_LABELS[kind]}
        value={input}
        onChange={(event) => setInput(event.target.value)}
      />
      <CheckboxList
        options={options.map(({ id, text }) => ({ id, text, checked: selectedIds.has(id) }))}
        onToggle={(id) => {
          const tag = options.find((option) => option.id === id);
          if (selectedIds.has(id)) onChange(selected.filter((other) => other.id !== id));
          else if (tag) onChange([...selected, { id, text: tag.text }]);
        }}
        emptyText={isPending ? 'טוען…' : 'לא נמצאו תוצאות'}
      />
      {isError && <ErrorText>הרשימה לא נטענה</ErrorText>}
      <button
        type="button"
        className="link text-xs"
        onClick={() => onChange([])}
        disabled={selected.length === 0}
      >
        ניקוי הבחירה
      </button>
    </div>
  );
}

interface CheckboxListProps {
  options: Array<{ id: string; text: string; checked: boolean }>;
  onToggle: (id: string) => void;
  emptyText: string;
}

export function CheckboxList({ options, onToggle, emptyText }: CheckboxListProps) {
  if (options.length === 0) return <p className="text-xs text-gray-600">{emptyText}</p>;
  return (
    <ul className="max-h-44 overflow-y-auto rounded-md border border-gray-200 text-sm">
      {options.map(({ id, text, checked }) => (
        <li key={id}>
          <label className="flex items-center gap-2 px-2 py-1.5 hover:bg-gray-50">
            <input type="checkbox" checked={checked} onChange={() => onToggle(id)} />
            {text}
          </label>
        </li>
      ))}
    </ul>
  );
}
