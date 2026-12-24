'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import type { Editor } from '@tiptap/core';
import {
  insertRangeCitation,
  insertMissingSourceCitation,
  getCitationList,
  type CitationRange,
} from '@/ui/extensions/source-citation';
import type { DbSourceItem } from '@/ui/hooks/use-sources';
import type { SourceSnapshotItem } from '@/ui/hooks/use-editor-state';
import { useListNavigation } from '@/ui/hooks/use-list-navigation';
import { normalizeHebrewPunctuation } from '@/lib/hebrew-punctuation';
import { buildSourceRangeLabel } from '@/lib/source-range-label';
import {
  buildCitationRangeFromSelection,
  type SelectedRange,
} from '@/lib/word-range';
import { SourceRangeViewer } from './source-range-viewer';

interface SourcesPanelProps {
  editor: Editor;
  sources: DbSourceItem[];
  revisionId: string;
  onAbstractAdd?: (item: SourceSnapshotItem) => void;
  onClose: () => void;
}

/**
 * Two-pane source-insertion panel.
 *
 *   Right pane (this file)         Left pane (SourceRangeViewer)
 *   ───────────────────────        ──────────────────────────────
 *   Searchable source list →       loaded text of the picked
 *   click sets start, then end     range, word-level highlighting,
 *   (optional, same book +         "select all" / "clear" buttons.
 *   sourceIndex >= start)
 *
 * Picker rules:
 *   - First click sets the start source (or replaces it if no end yet
 *     and the click is on a different source).
 *   - Subsequent click on a source in the SAME book with sourceIndex >=
 *     start.sourceIndex sets the end source.
 *   - Clicking the current start with no end picked clears the start.
 *   - Clicking a source that breaks same-book / order invariants resets
 *     the picker and sets the click as the new start.
 *
 * Confirm:
 *   - Disabled until a non-empty word selection exists.
 *   - The word selection drives the final range (sub-range trim is
 *     automatic — see lib/word-range.ts).
 *   - Two confirm buttons when onAbstractAdd is provided:
 *       "הוסף לתוכן"   → insertRangeCitation in the editor body
 *       "הוסף לרשימה"   → onAbstractAdd only, no inline insert
 */
export function SourcesPanel({
  editor,
  sources,
  revisionId,
  onAbstractAdd,
  onClose,
}: SourcesPanelProps) {
  const [query, setQuery] = useState('');
  const [showMissing, setShowMissing] = useState(false);
  const [missingText, setMissingText] = useState('');
  const [submittingMissing, setSubmittingMissing] = useState(false);
  const [startSource, setStartSource] = useState<DbSourceItem | null>(null);
  const [endSource, setEndSource] = useState<DbSourceItem | null>(null);
  const [wordSelection, setWordSelection] = useState<SelectedRange | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const normalizedQuery = normalizeHebrewPunctuation(query.trim().toLowerCase());
  const filtered = normalizedQuery
    ? sources.filter((s) => {
        const label = normalizeHebrewPunctuation(s.label.toLowerCase());
        const book = normalizeHebrewPunctuation(s.book.toLowerCase());
        return label.includes(normalizedQuery) || book.includes(normalizedQuery);
      })
    : sources;

  const visible = filtered.slice(0, 50);
  const nav = useListNavigation(visible, (s) => s.id);

  /** Sources making up the picker range (in reading order). */
  const rangeSources = useMemo<DbSourceItem[]>(() => {
    if (!startSource) return [];
    if (!endSource || endSource.id === startSource.id) return [startSource];
    return sources
      .filter(
        (s) =>
          s.bookIndex === startSource.bookIndex &&
          s.sourceIndex >= startSource.sourceIndex &&
          s.sourceIndex <= endSource.sourceIndex,
      )
      .sort((a, b) => a.sourceIndex - b.sourceIndex);
  }, [sources, startSource, endSource]);

  function canBeEnd(s: DbSourceItem): boolean {
    if (!startSource) return false;
    if (s.bookIndex !== startSource.bookIndex) return false;
    if (s.sourceIndex < startSource.sourceIndex) return false;
    return true;
  }

  function handleRowClick(source: DbSourceItem) {
    setWordSelection(null);
    if (!startSource) {
      setStartSource(source);
      setEndSource(null);
      return;
    }
    if (!endSource) {
      if (source.id === startSource.id) {
        // Clicking the picked start clears it.
        setStartSource(null);
        return;
      }
      if (canBeEnd(source)) {
        setEndSource(source);
        return;
      }
      // Invalid as end → treat as a new start.
      setStartSource(source);
      setEndSource(null);
      return;
    }
    // Both picked already → start over with this click as the new start.
    setStartSource(source);
    setEndSource(null);
  }

  function handleReset() {
    setStartSource(null);
    setEndSource(null);
    setWordSelection(null);
  }

  function buildFinalRange(): {
    range: CitationRange;
    snapshotItem: SourceSnapshotItem;
  } | null {
    if (!wordSelection || !startSource) return null;
    const range = buildCitationRangeFromSelection(wordSelection, startSource.bookIndex);
    // Look up labels for the start/end sources so we can build the snapshot
    // label. After word-based trim, the start/end may differ from the
    // picker's original start/end.
    const startSrc = sources.find((s) => s.id === range.startSourceId);
    const endSrc = sources.find((s) => s.id === range.endSourceId);
    if (!startSrc || !endSrc) return null;
    const label = buildSourceRangeLabel(startSrc.label, endSrc.label);
    const id = `${range.startSourceId}:${range.startWordIndex}-${range.endSourceId}:${range.endWordIndex}`;
    const snapshotItem: SourceSnapshotItem = {
      id,
      label,
      book: startSrc.book,
      bookIndex: range.bookIndex,
      startSourceId: range.startSourceId,
      startSourceIndex: range.startSourceIndex,
      startWordIndex: range.startWordIndex,
      endSourceId: range.endSourceId,
      endSourceIndex: range.endSourceIndex,
      endWordIndex: range.endWordIndex,
    };
    return { range, snapshotItem };
  }

  function handleConfirmInline() {
    const built = buildFinalRange();
    if (!built) return;
    insertRangeCitation(editor, built.range);
    onClose();
  }

  function handleConfirmAbstract() {
    const built = buildFinalRange();
    if (!built || !onAbstractAdd) return;
    onAbstractAdd(built.snapshotItem);
    onClose();
  }

  async function handleMissingSubmit() {
    if (!missingText.trim()) return;
    setSubmittingMissing(true);
    try {
      const citations = getCitationList(editor.state.doc);
      const citationNumber = citations.length + 1;

      insertMissingSourceCitation(editor, missingText.trim());

      await fetch(`/api/revisions/${revisionId}/missing-sources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ citationNumber, text: missingText.trim() }),
      });

      onClose();
    } finally {
      setSubmittingMissing(false);
    }
  }

  const confirmEnabled = !!wordSelection;
  const statusMessage = !startSource
    ? 'בחר מקור התחלה ברשימה'
    : !endSource
      ? 'בחר מקור סיום (אופציונלי) או סמן מילים בטקסט'
      : 'סמן את המילים שברצונך לצטט';

  if (showMissing) {
    return (
      <div
        ref={panelRef}
        className="absolute z-50 mt-1 w-80 rounded-lg border border-gray-200 bg-white shadow-lg"
        dir="rtl"
      >
        <div className="border-b border-gray-100 px-3 py-2">
          <p className="text-xs font-medium text-gray-600">מקור חסר</p>
        </div>
        <div className="p-3 space-y-2">
          <p className="text-xs text-gray-600">תאר את המקור החסר:</p>
          <textarea
            autoFocus
            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            rows={3}
            placeholder="תיאור המקור..."
            value={missingText}
            onChange={(e) => setMissingText(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="flex-1 rounded bg-amber-600 px-2 py-1.5 text-xs text-white hover:bg-amber-700 disabled:opacity-50"
              onClick={handleMissingSubmit}
              disabled={submittingMissing || !missingText.trim()}
            >
              {submittingMissing ? 'מוסיף...' : 'הוסף'}
            </button>
            <button
              type="button"
              className="rounded bg-gray-100 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-200"
              onClick={() => setShowMissing(false)}
            >
              חזרה
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      className="absolute z-50 mt-1 w-190 max-w-[95vw] rounded-lg border border-gray-200 bg-white shadow-lg"
      dir="rtl"
    >
      <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
        <p className="text-xs font-medium text-gray-600">הוסף מקור</p>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-amber-700">{statusMessage}</span>
          <button
            type="button"
            onClick={handleReset}
            disabled={!startSource}
            className="rounded border border-gray-300 px-2 py-0.5 text-[11px] text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            אפס בחירה
          </button>
        </div>
      </div>

      <div className="flex gap-2 p-2">
        {/* Right pane — searchable source list */}
        <div className="w-72 shrink-0 border-l border-gray-100 pl-2">
          <input
            autoFocus
            type="text"
            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            placeholder="חיפוש מקור..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="mt-2 max-h-72 overflow-y-auto">
            {visible.map((source, index) => {
              const isStart = startSource?.id === source.id;
              const isEnd = endSource?.id === source.id;
              const disabled =
                !!startSource &&
                !endSource &&
                source.id !== startSource.id &&
                !canBeEnd(source);
              return (
                <div
                  key={source.id}
                  ref={nav.setItemRef(source.id)}
                  className={`flex items-center justify-between gap-1 rounded px-2 py-1 text-sm ${
                    index === nav.activeIndex ? 'bg-amber-50' : 'hover:bg-gray-50'
                  } ${disabled ? 'opacity-40' : 'cursor-pointer'}`}
                  onMouseEnter={() => nav.setActiveIndex(index)}
                  onClick={() => {
                    if (!disabled) handleRowClick(source);
                  }}
                >
                  <div className="flex-1 text-right">
                    <span className="font-medium text-gray-700">{source.label}</span>
                    <span className="mr-1 text-[10px] text-gray-400">({source.book})</span>
                  </div>
                  {isStart && (
                    <span className="rounded bg-amber-600 px-1 text-[10px] text-white">
                      התחלה
                    </span>
                  )}
                  {isEnd && (
                    <span className="rounded bg-amber-700 px-1 text-[10px] text-white">
                      סיום
                    </span>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="px-3 py-2 text-xs text-gray-400">לא נמצאו מקורות</p>
            )}
          </div>
        </div>

        {/* Left pane — range text viewer + word selection */}
        <div className="min-w-0 flex-1">
          <SourceRangeViewer
            sources={rangeSources}
            selection={wordSelection}
            onSelectionChange={setWordSelection}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-2">
        <button
          type="button"
          className="rounded bg-gray-50 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-100"
          onClick={() => setShowMissing(true)}
        >
          מקור חסר
        </button>
        <div className="flex gap-2">
          {onAbstractAdd && (
            <button
              type="button"
              className="rounded border border-amber-400 bg-white px-3 py-1.5 text-xs text-amber-700 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
              onClick={handleConfirmAbstract}
              disabled={!confirmEnabled}
              title="הוסף לרשימת המקורות בלבד, מבלי להכניס לגוף המאמר"
            >
              הוסף לרשימה
            </button>
          )}
          <button
            type="button"
            className="rounded bg-amber-600 px-3 py-1.5 text-xs text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
            onClick={handleConfirmInline}
            disabled={!confirmEnabled}
          >
            הוסף לתוכן
          </button>
        </div>
      </div>
    </div>
  );
}
