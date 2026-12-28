'use client';

import { useRef } from 'react';
import { rangeIncludesWord, type CitationRange } from '@/domain/content/citation';
import type { Source } from '@/domain/source/catalog';
import {
  buildCitationRangeFromSelection,
  snapSelectionToWords,
  type SelectedRange,
} from '@/lib/word-range';
import { useSourceTexts, type SourceText } from '@/ui/hooks/use-source-texts';
import { SourceWords } from './source-words';

interface SourceRangeViewerProps {
  /** The picked sources, all of one book, in reading order. */
  sources: Source[];
  /** Shown while there are none. */
  emptyText: string;
  range: CitationRange | null;
  onRangeChange: (range: CitationRange | null) => void;
}

/** Shows the text of the picked sources, to mark the cited words with the mouse. */
export function SourceRangeViewer({
  sources,
  emptyText,
  range,
  onRangeChange,
}: SourceRangeViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const texts = useSourceTexts(sources);
  const everything = selectEverything(texts);

  function select(selection: SelectedRange) {
    onRangeChange(buildCitationRangeFromSelection(selection, sources[0].bookIndex));
  }

  function handleMouseUp() {
    const selection = window.getSelection();
    if (!containerRef.current || !selection || selection.isCollapsed) return;
    const words = snapSelectionToWords(selection, containerRef.current);
    if (!words) return;
    // From here the words are highlighted by us, so that they stay marked
    // when the focus moves to a button.
    selection.removeAllRanges();
    select(words);
  }

  return (
    <div>
      <div
        ref={containerRef}
        onMouseUp={handleMouseUp}
        className="h-72 space-y-4 overflow-y-auto rounded-md border border-gray-200 bg-gray-50 p-3 font-serif leading-7"
      >
        {sources.length === 0 && <p className="font-sans text-sm text-gray-600">{emptyText}</p>}
        {texts.map((text) => (
          <section key={text.source.id}>
            <h3 className="font-sans text-xs text-gray-600">{text.source.label}</h3>
            <SourceWords
              text={text}
              isHighlighted={(sourceIndex, wordIndex) =>
                range !== null && rangeIncludesWord(range, sourceIndex, wordIndex)
              }
            />
          </section>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => everything && select(everything)}
          disabled={!everything}
        >
          סימון הכול
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onRangeChange(null)}
          disabled={!range}
        >
          ניקוי הסימון
        </button>
        <p role="status" className="text-xs text-gray-600">
          {range
            ? `סומנו ${countWords(texts, range)} מילים`
            : sources.length > 0 && 'יש לסמן בטקסט את המילים המצוטטות'}
        </p>
      </div>
    </div>
  );
}

/** From the first word to the last, or null while a text is missing. */
function selectEverything(texts: SourceText[]): SelectedRange | null {
  const first = texts.at(0);
  const last = texts.at(-1);
  if (!first || !last?.words || texts.some((text) => !text.words)) return null;
  return {
    start: { sourceId: first.source.id, sourceIndex: first.source.sourceIndex, wordIndex: 0 },
    end: {
      sourceId: last.source.id,
      sourceIndex: last.source.sourceIndex,
      wordIndex: last.words.length - 1,
    },
  };
}

function countWords(texts: SourceText[], range: CitationRange): number {
  return texts.reduce(
    (count, { source, words }) =>
      count +
      (words ?? []).filter((_, index) => rangeIncludesWord(range, source.sourceIndex, index))
        .length,
    0,
  );
}
