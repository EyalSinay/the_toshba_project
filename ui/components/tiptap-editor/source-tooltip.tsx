'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CitationRange } from '@/ui/extensions/source-citation';
import { useSources, type DbSourceItem } from '@/ui/hooks/use-sources';
import { useSourceRangeText } from '@/ui/hooks/use-source-range-text';
import { splitToWords } from '@/lib/word-range';

interface SourceTooltipProps {
  range: CitationRange;
  children: React.ReactNode;
}

const FADE_MS = 500;
const HIDE_DELAY_MS = FADE_MS + 50;

function isWordHighlighted(
  sourceIndex: number,
  wordIndex: number,
  range: CitationRange,
): boolean {
  if (sourceIndex < range.startSourceIndex || sourceIndex > range.endSourceIndex) {
    return false;
  }
  if (sourceIndex === range.startSourceIndex && wordIndex < range.startWordIndex) return false;
  if (sourceIndex === range.endSourceIndex && wordIndex > range.endWordIndex) return false;
  return true;
}

export function SourceTooltip({ range, children }: SourceTooltipProps) {
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const allSources = useSources();
  // The sources that make up the range, in reading order. Resolved
  // entirely from the in-memory sources cache — no extra network call.
  const rangeSources = useMemo<DbSourceItem[]>(() => {
    return allSources
      .filter(
        (s) =>
          s.bookIndex === range.bookIndex &&
          s.sourceIndex >= range.startSourceIndex &&
          s.sourceIndex <= range.endSourceIndex,
      )
      .sort((a, b) => a.sourceIndex - b.sourceIndex);
  }, [allSources, range]);

  // Fetch only while the tooltip is visible. Cache is shared with the
  // picker via the module-level map inside use-source-range-text.
  const { entries, loading } = useSourceRangeText(visible ? rangeSources : [], 0);

  useEffect(
    () => () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    },
    [],
  );

  function show() {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    setVisible(true);
    setHovered(true);
  }

  function scheduleHide() {
    setHovered(false);
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => {
      setVisible(false);
      hideTimeoutRef.current = null;
    }, HIDE_DELAY_MS);
  }

  return (
    <span className="relative" onMouseEnter={show} onMouseLeave={scheduleHide}>
      {children}
      {visible && (
        <span
          className="absolute bottom-full right-0 z-50 mb-1 max-w-md min-w-64 rounded-lg border border-gray-200 bg-white p-2 text-xs shadow-lg"
          style={{
            opacity: hovered ? 1 : 0,
            transition: `opacity ${FADE_MS}ms ease-in-out`,
          }}
          dir="rtl"
          onMouseEnter={show}
          onMouseLeave={scheduleHide}
        >
          {rangeSources.length === 0 ? (
            <span className="text-gray-400">לא נמצא מקור</span>
          ) : loading && entries.every((e) => e.text === null) ? (
            <span className="text-gray-400">טוען...</span>
          ) : (
            <div className="max-h-64 overflow-y-auto leading-relaxed text-gray-800">
              {entries.map((entry, blockIdx) => (
                <div key={entry.source.id} className={blockIdx > 0 ? 'mt-6' : ''}>
                  {entry.text === null ? (
                    <span className="text-gray-400">טוען...</span>
                  ) : (
                    splitToWords(entry.text).map((word, wIdx, arr) => {
                      const hi = isWordHighlighted(entry.source.sourceIndex, wIdx, range);
                      return (
                        <span key={wIdx}>
                          <span className={hi ? 'rounded bg-amber-200 px-0.5' : ''}>
                            {word}
                          </span>
                          {wIdx < arr.length - 1 && ' '}
                        </span>
                      );
                    })
                  )}
                </div>
              ))}
            </div>
          )}
        </span>
      )}
    </span>
  );
}
