'use client';

import { Fragment } from 'react';
import type { SourceText } from '@/ui/hooks/use-source-texts';

interface SourceWordsProps {
  text: SourceText;
  isHighlighted: (sourceIndex: number, wordIndex: number) => boolean;
}

/**
 * The words of one source, some of them highlighted. The data attributes are
 * what lib/word-range reads a mouse selection from. Only inline elements: the
 * tooltip shows this inside a paragraph.
 */
export function SourceWords({ text: { source, words, failed }, isHighlighted }: SourceWordsProps) {
  if (failed) return <span className="block text-red-700">טקסט המקור לא נטען</span>;
  if (!words) return <span className="block text-gray-600">טוען…</span>;
  return (
    <span className="block">
      {words.map((word, index) => (
        // The position is the word's identity: ranges are stored by it.
        <Fragment key={index}>
          {index > 0 && ' '}
          <span
            data-source-id={source.id}
            data-source-index={source.sourceIndex}
            data-word-index={index}
            className={
              isHighlighted(source.sourceIndex, index) ? 'rounded bg-amber-200 px-0.5' : undefined
            }
          >
            {word}
          </span>
        </Fragment>
      ))}
    </span>
  );
}
