'use client';

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { rangeIncludesWord, type CitationRange } from '@/domain/content/citation';
import { useSourceTexts } from '@/ui/hooks/use-source-texts';
import { sourcesInRange, useSources } from '@/ui/hooks/use-sources';
import { SourceWords } from './source-words';

const WIDTH = 384;
const MARGIN = 8;
/** Room the text needs above its trigger; with less, it opens below. */
const HEIGHT = 280;
/** Time to move the mouse from the trigger into the text. */
const CLOSE_DELAY_MS = 250;

function placeNextTo(trigger: HTMLElement): React.CSSProperties {
  const box = trigger.getBoundingClientRect();
  const width = Math.min(WIDTH, window.innerWidth - 2 * MARGIN);
  const left = Math.min(Math.max(box.right - width, MARGIN), window.innerWidth - width - MARGIN);
  return box.top > HEIGHT
    ? { width, left, bottom: window.innerHeight - box.top + 4 }
    : { width, left, top: box.bottom + 4 };
}

interface SourceTooltipProps {
  range: CitationRange;
  children: ReactNode;
  /** Lets the keyboard reach it. Off inside a text, where each badge would be a stop. */
  focusable?: boolean;
}

/** Shows the cited text, with the cited words highlighted, on hover or focus. */
export function SourceTooltip({ range, children, focusable = false }: SourceTooltipProps) {
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [position, setPosition] = useState<React.CSSProperties | null>(null);
  const isOpen = position !== null;

  function open() {
    clearTimeout(closeTimer.current);
    if (!isOpen && triggerRef.current) setPosition(placeNextTo(triggerRef.current));
  }

  function closeSoon() {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPosition(null), CLOSE_DELAY_MS);
  }

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  return (
    <span
      ref={triggerRef}
      onMouseEnter={open}
      onMouseLeave={closeSoon}
      onFocus={open}
      onBlur={closeSoon}
      onKeyDown={(event) => event.key === 'Escape' && setPosition(null)}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={isOpen ? id : undefined}
    >
      {children}
      {position && (
        <span
          id={id}
          role="tooltip"
          style={position}
          className="card fixed z-40 block max-h-64 overflow-y-auto p-3 font-serif text-base leading-relaxed text-gray-900 shadow-lg"
        >
          <CitedText range={range} />
        </span>
      )}
    </span>
  );
}

/** Loads the catalog and the texts only once the tooltip opens. */
function CitedText({ range }: { range: CitationRange }) {
  const { sources, isReady, isError } = useSources();
  const cited = useMemo(() => sourcesInRange(sources, range), [sources, range]);
  const texts = useSourceTexts(cited);

  if (isError) return 'המקור לא נטען';
  if (!isReady) return 'טוען…';
  if (cited.length === 0) return 'המקור לא נמצא';
  return texts.map((text) => (
    <SourceWords
      key={text.source.id}
      text={text}
      isHighlighted={(sourceIndex, wordIndex) => rangeIncludesWord(range, sourceIndex, wordIndex)}
    />
  ));
}
