'use client';

import { useId, useState } from 'react';
import type { CitationRange } from '@/domain/content/citation';
import { sourceEntry, type SourceEntry } from '@/domain/content/snapshot';
import { ErrorText } from '@/ui/components/error-text';
import { optionId, useListNavigation } from '@/ui/hooks/use-list-navigation';
import { canEndRange, useSourceRangePicker } from '@/ui/hooks/use-source-range-picker';
import { useRememberSources, useSourceSearch } from '@/ui/hooks/use-sources';
import { InsertPanel } from './insert-panel';
import { MissingSourceForm } from './missing-source-form';
import { SourceRangeViewer } from './source-range-viewer';

interface SourcesPanelProps {
  onInsert: (range: CitationRange) => void;
  onInsertMissing: (text: string) => Promise<void>;
  /** Attaches the range to the document without citing it in the text. */
  onAttach?: (source: SourceEntry) => void;
  onClose: () => void;
}

/** Cites a range of words from the catalog, or a source missing from it. */
export function SourcesPanel({ onInsert, onInsertMissing, onAttach, onClose }: SourcesPanelProps) {
  const listId = useId();
  const [input, setInput] = useState('');
  const [describingMissing, setDescribingMissing] = useState(false);
  const { results: matches, searching, failed } = useSourceSearch(input, { browse: true });
  const { start, end, picked, pickedFailed, pick, reset, range, setRange } = useSourceRangePicker();
  const rememberSources = useRememberSources();
  const { activeItem, setActiveId, handleArrows } = useListNavigation(matches);

  if (describingMissing) {
    return (
      <InsertPanel title="מקור חסר" onClose={onClose} className="w-80">
        <MissingSourceForm
          onSubmit={async (text) => {
            await onInsertMissing(text);
            onClose();
          }}
          onBack={() => setDescribingMissing(false)}
        />
      </InsertPanel>
    );
  }

  function insert() {
    if (!range) return;
    rememberSources(picked);
    onInsert(range);
    onClose();
  }

  function attach() {
    const first = picked.find(({ id }) => id === range?.startSourceId);
    const last = picked.find(({ id }) => id === range?.endSourceId);
    if (!range || !first || !last) return;
    onAttach?.(sourceEntry(range, first, last));
    onClose();
  }

  return (
    <InsertPanel title="הוספת מקור" onClose={onClose} className="w-200">
      <div className="flex flex-col gap-3 p-3 md:flex-row">
        <div className="md:w-72 md:shrink-0">
          <input
            // The panel opens on the user's request, to type here.
            autoFocus
            type="text"
            role="combobox"
            aria-expanded={matches.length > 0}
            aria-controls={listId}
            aria-activedescendant={activeItem && optionId(activeItem.id)}
            className="field"
            aria-label="חיפוש מקור"
            placeholder="חיפוש מקור"
            autoComplete="off"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (handleArrows(event)) return;
              if (event.key !== 'Enter') return;
              event.preventDefault();
              // While results are on their way, Enter would pick from an outdated list.
              if (activeItem && !searching) pick(activeItem);
            }}
          />
          <p role="status" className="my-2 text-xs text-gray-600">
            {!start && 'יש לבחור את המקור שבו הציטוט מתחיל'}
            {start && !end && 'אפשר לבחור גם מקור סיום, מאותו ספר'}
          </p>
          <ul id={listId} role="listbox" aria-label="מקורות" className="h-60 overflow-y-auto">
            {matches.map((source) => (
              <li
                key={source.id}
                id={optionId(source.id)}
                role="option"
                aria-selected={source === activeItem}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1 text-start text-sm ${
                    source === activeItem ? 'bg-amber-50' : ''
                  } ${start && !end && !canEndRange(start, source) ? 'text-gray-500' : ''}`}
                  onMouseEnter={() => setActiveId(source.id)}
                  onClick={() => pick(source)}
                >
                  <span className="flex-1">{source.label}</span>
                  {source.id === start?.id && <RangeEndBadge>התחלה</RangeEndBadge>}
                  {source.id === end?.id && <RangeEndBadge>סיום</RangeEndBadge>}
                </button>
              </li>
            ))}
          </ul>
          {failed && <ErrorText>רשימת המקורות לא נטענה</ErrorText>}
          {searching && matches.length === 0 && (
            <p className="text-sm text-gray-600">טוען מקורות…</p>
          )}
          {!searching && !failed && matches.length === 0 && (
            <p className="text-sm text-gray-600">לא נמצאו מקורות</p>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <SourceRangeViewer
            sources={picked}
            emptyText={getEmptyText({ hasPicked: start !== null, failed: pickedFailed })}
            range={range}
            onRangeChange={setRange}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-gray-200 p-3">
        <button type="button" className="btn btn-primary btn-sm" onClick={insert} disabled={!range}>
          הוספה לטקסט
        </button>
        {onAttach && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={attach}
            disabled={!range}
            title="הוספה לרשימת המקורות בלבד, בלי להכניס לטקסט"
          >
            הוספה לרשימה בלבד
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={reset}
          disabled={!start}
        >
          בחירה מחדש
        </button>
        <button
          type="button"
          className="link ms-auto text-sm"
          onClick={() => setDescribingMissing(true)}
        >
          המקור לא נמצא ברשימה
        </button>
      </div>
    </InsertPanel>
  );
}

function getEmptyText({ hasPicked, failed }: { hasPicked: boolean; failed: boolean }): string {
  if (failed) return 'המקורות לא נטענו';
  return hasPicked ? 'טוען…' : 'הטקסט יופיע כאן אחרי בחירת מקור.';
}

function RangeEndBadge({ children }: { children: string }) {
  return <span className="rounded bg-amber-700 px-1.5 text-xs text-white">{children}</span>;
}
