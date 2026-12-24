'use client';

import { useId, useState } from 'react';
import { completePrefix } from '@/lib/complete-prefix';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import { optionId, useListNavigation } from '@/ui/hooks/use-list-navigation';
import { useSearch, type SearchKind, type SearchResult } from '@/ui/hooks/use-search';
import { api } from '@/ui/lib/api';
import { InsertPanel } from './insert-panel';

const TEXTS: Record<SearchKind, { title: string; placeholder: string; canCreate: boolean }> = {
  topics: { title: 'הוספת נושא', placeholder: 'חיפוש או יצירה של נושא', canCreate: true },
  sages: { title: 'הוספת חכם', placeholder: 'חיפוש או יצירה של חכם', canCreate: true },
  articles: { title: 'הפניה למאמר', placeholder: 'חיפוש לפי שם המאמר', canCreate: false },
};

interface EntityPanelProps {
  kind: SearchKind;
  onInsert: (entity: SearchResult) => void;
  /** Attaches the entity to the document without mentioning it in the text. */
  onAttach?: (entity: SearchResult) => void;
  onClose: () => void;
}

type EntityHandler = (entity: SearchResult) => void;

/** Finds a topic, a sage or an article, or creates a topic or a sage. */
export function EntityPanel({ kind, onInsert, onAttach, onClose }: EntityPanelProps) {
  const texts = TEXTS[kind];
  const listId = useId();
  const [input, setInput] = useState('');
  const { results, searching, failed } = useSearch(kind, input);
  const { activeItem, setActiveId, handleArrows } = useListNavigation(results);
  const { pending, error, run } = useAction();

  const newText = input.trim();
  const mayCreate =
    texts.canCreate &&
    newText !== '' &&
    !searching &&
    !results.some((result) => result.text === newText);

  function finish(handler: EntityHandler, entity: SearchResult) {
    handler(entity);
    onClose();
  }

  function create(handler: EntityHandler) {
    if (pending) return;
    void run(async () => {
      const body = { text: newText };
      finish(handler, await api<SearchResult>(`/api/${kind}`, { method: 'POST', body }));
    });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (handleArrows(event)) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      // While results are on their way, Enter would pick from an outdated list.
      if (searching) return;
      if (activeItem) finish(onInsert, activeItem);
      else if (mayCreate) create(onInsert);
    }
    // In right-to-left text the left arrow points onwards: complete a word.
    const { selectionStart, value } = event.currentTarget;
    if (event.key === 'ArrowLeft' && activeItem && selectionStart === value.length) {
      const completed = completePrefix(input, activeItem.text);
      if (completed === null) return;
      event.preventDefault();
      setInput(completed);
    }
  }

  return (
    <InsertPanel title={texts.title} onClose={onClose}>
      <div className="p-2">
        <input
          // The panel opens on the user's request, to type here.
          autoFocus
          type="text"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={activeItem && optionId(activeItem.id)}
          aria-label={texts.placeholder}
          autoComplete="off"
          className="field"
          placeholder={texts.placeholder}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </div>
      <ul id={listId} role="listbox" aria-label={texts.title} className="max-h-56 overflow-y-auto">
        {results.map((result) => (
          <li
            key={result.id}
            id={optionId(result.id)}
            role="option"
            aria-selected={result === activeItem}
            className="flex items-center gap-2 px-3 py-1 aria-selected:bg-blue-50"
            onMouseEnter={() => setActiveId(result.id)}
          >
            <button
              type="button"
              className="flex-1 py-1 text-start text-sm"
              onClick={() => finish(onInsert, result)}
            >
              {result.text}
            </button>
            {onAttach && <AttachButton onClick={() => finish(onAttach, result)} />}
          </li>
        ))}
      </ul>
      {mayCreate && (
        <div className="flex items-center gap-2 border-t border-gray-200 px-3 py-1">
          <button
            type="button"
            className="link flex-1 py-1 text-start text-sm"
            onClick={() => create(onInsert)}
            disabled={pending}
          >
            {pending ? 'יוצר…' : `יצירת "${newText}"`}
          </button>
          {onAttach && <AttachButton onClick={() => create(onAttach)} disabled={pending} />}
        </div>
      )}
      <p role="status" className="px-3 pb-2 text-sm text-gray-600 empty:hidden">
        {getStatus({
          hasInput: newText !== '',
          searching,
          failed,
          count: results.length,
          mayCreate,
        })}
      </p>
      <ErrorText className="px-3 pb-2">{error}</ErrorText>
    </InsertPanel>
  );
}

function getStatus(state: {
  hasInput: boolean;
  searching: boolean;
  failed: boolean;
  count: number;
  mayCreate: boolean;
}): string {
  if (!state.hasInput) return 'יש להקליד כדי לחפש';
  if (state.failed) return 'החיפוש נכשל';
  if (state.count > 0) return '';
  if (state.searching) return 'מחפש…';
  return state.mayCreate ? '' : 'לא נמצאו תוצאות';
}

function AttachButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      className="shrink-0 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700 hover:bg-blue-100"
      title="הוספה לרשימה בלבד, בלי להכניס לטקסט"
      onClick={onClick}
      disabled={disabled}
    >
      רקע
    </button>
  );
}
