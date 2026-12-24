'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { DbSourceItem } from '@/ui/hooks/use-sources';
import { useSourceRangeText } from '@/ui/hooks/use-source-range-text';
import {
  snapSelectionToWords,
  splitToWords,
  type SelectedRange,
} from '@/lib/word-range';

interface SourceRangeViewerProps {
  /**
   * Sources in the picker range, in reading order. Empty means "nothing
   * picked yet" — the viewer shows a placeholder.
   */
  sources: DbSourceItem[];
  /** Current word selection (drives highlight). null = no selection. */
  selection: SelectedRange | null;
  /** Called whenever the user finishes a drag (mouseup). */
  onSelectionChange: (selection: SelectedRange | null) => void;
}

function isWordInSelection(
  sourceIndex: number,
  wordIndex: number,
  selection: SelectedRange | null,
): boolean {
  if (!selection) return false;
  const { start, end } = selection;
  if (sourceIndex < start.sourceIndex || sourceIndex > end.sourceIndex) return false;
  if (sourceIndex === start.sourceIndex && wordIndex < start.wordIndex) return false;
  if (sourceIndex === end.sourceIndex && wordIndex > end.wordIndex) return false;
  return true;
}

export function SourceRangeViewer({
  sources,
  selection,
  onSelectionChange,
}: SourceRangeViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { entries, loading } = useSourceRangeText(sources);

  // Compute the per-source word arrays once per text change. The viewer
  // renders one block per source; each block contributes a contiguous
  // index range to (sourceIndex, wordIndex) coordinates.
  const wordBlocks = useMemo(
    () =>
      entries.map((e) => ({
        source: e.source,
        words: e.text === null ? null : splitToWords(e.text),
      })),
    [entries],
  );

  function handleMouseUp() {
    const sel = window.getSelection();
    if (!containerRef.current) return;
    const snapped = snapSelectionToWords(sel, containerRef.current);
    if (snapped) {
      // Clear native browser highlight — we render our own via the
      // .word--selected class so highlight stays visible across re-renders
      // and survives clicking buttons below.
      sel?.removeAllRanges();
      onSelectionChange(snapped);
    }
  }

  function handleSelectAll() {
    if (wordBlocks.length === 0) return;
    // First non-empty word in the first source; last non-empty word in the
    // last source (with at least one word).
    const first = wordBlocks[0];
    const last = wordBlocks[wordBlocks.length - 1];
    if (!first.words || !last.words || first.words.length === 0 || last.words.length === 0) {
      return;
    }
    onSelectionChange({
      start: {
        sourceId: first.source.id,
        sourceIndex: first.source.sourceIndex,
        wordIndex: 0,
      },
      end: {
        sourceId: last.source.id,
        sourceIndex: last.source.sourceIndex,
        wordIndex: last.words.length - 1,
      },
    });
  }

  function handleClear() {
    onSelectionChange(null);
  }

  // Clear native selection if it lingers (e.g. clicking buttons sometimes
  // leaves a drag-selection visible).
  useEffect(() => {
    if (!selection) return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) sel.removeAllRanges();
  }, [selection]);

  return (
    <div className="flex flex-col" dir="rtl">
      <div
        ref={containerRef}
        onMouseUp={handleMouseUp}
        className="min-h-72 max-h-72 overflow-y-auto rounded border border-gray-200 bg-gray-50 p-3 text-sm leading-7"
        style={{ userSelect: 'text' }}
      >
        {sources.length === 0 && (
          <p className="text-xs text-gray-400">
            בחר מקור התחלה ברשימה כדי לטעון את הטקסט.
          </p>
        )}
        {sources.length > 0 && loading && entries.every((e) => e.text === null) && (
          <p className="text-xs text-gray-400">טוען טקסט...</p>
        )}
        {wordBlocks.map((block, blockIdx) => (
          <div key={block.source.id} className={blockIdx > 0 ? 'mt-6' : ''}>
            <p className="mb-1 text-[10px] font-medium text-gray-500">
              {block.source.label}
            </p>
            {block.words === null ? (
              <span className="text-xs text-gray-400">טוען...</span>
            ) : (
              block.words.map((word, wIdx) => {
                const selected = isWordInSelection(
                  block.source.sourceIndex,
                  wIdx,
                  selection,
                );
                return (
                  <span key={wIdx}>
                    <span
                      data-source-id={block.source.id}
                      data-source-index={block.source.sourceIndex}
                      data-word-index={wIdx}
                      className={
                        selected
                          ? 'bg-amber-300 rounded px-0.5 cursor-text'
                          : 'cursor-text'
                      }
                    >
                      {word}
                    </span>
                    {wIdx < block.words!.length - 1 && ' '}
                  </span>
                );
              })
            )}
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSelectAll}
            disabled={sources.length === 0 || loading}
            className="rounded border border-gray-300 px-2 py-1 text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            בחר הכל
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!selection}
            className="rounded border border-gray-300 px-2 py-1 text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            נקה בחירה
          </button>
        </div>
        {selection ? (
          <span className="text-[11px] text-gray-500">
            סומנו{' '}
            {countSelectedWords(wordBlocks, selection)} מילים
          </span>
        ) : (
          <span className="text-[11px] text-amber-700">בחר מילים כדי להמשיך</span>
        )}
      </div>
    </div>
  );
}

function countSelectedWords(
  blocks: { source: DbSourceItem; words: string[] | null }[],
  selection: SelectedRange,
): number {
  let n = 0;
  for (const b of blocks) {
    if (!b.words) continue;
    if (
      b.source.sourceIndex < selection.start.sourceIndex ||
      b.source.sourceIndex > selection.end.sourceIndex
    ) {
      continue;
    }
    const first =
      b.source.sourceIndex === selection.start.sourceIndex ? selection.start.wordIndex : 0;
    const last =
      b.source.sourceIndex === selection.end.sourceIndex
        ? selection.end.wordIndex
        : b.words.length - 1;
    n += Math.max(0, last - first + 1);
  }
  return n;
}
