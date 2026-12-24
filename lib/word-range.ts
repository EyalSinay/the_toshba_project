/**
 * Word-level selection helpers for the source-range picker.
 *
 * The picker renders the loaded source range as a sequence of word `<span>`s
 * with these data attributes:
 *   - data-source-id     — Source.id of the word's source
 *   - data-source-index  — Source.sourceIndex (0-based, position in book)
 *   - data-word-index    — 0-based word position within THIS source
 *
 * The user selects words by mouse drag. On `mouseup`, the panel calls
 * `snapSelectionToWords(getSelection(), container)` to extract the word
 * coordinates of the selection endpoints. Mid-word selections snap outward
 * naturally — each `data-word-index` span is an atomic unit, so any DOM
 * position inside the span resolves to the whole word.
 */

import type { CitationRange } from '@/ui/extensions/source-citation';

export interface WordCoord {
  sourceId: string;
  sourceIndex: number;
  wordIndex: number;
}

export interface SelectedRange {
  start: WordCoord;
  end: WordCoord;
}

/**
 * Splits a source's text into the same word array the picker uses to
 * assign `data-word-index`. Empty strings (from leading / trailing /
 * doubled spaces) are kept so indexes stay stable across the picker, the
 * snapshot, and the hover tooltip.
 */
export function splitToWords(text: string): string[] {
  return text.split(' ');
}

/**
 * Walks up from a DOM node to the nearest ancestor that carries the
 * three word-coordinate data attributes. Returns null when no such
 * ancestor exists (selection in a gap, inside the spacer, etc.).
 */
export function readWordCoordFromNode(node: Node | null): WordCoord | null {
  let el: Element | null =
    node instanceof Element ? node : (node?.parentElement ?? null);
  while (el && !el.hasAttribute('data-word-index')) {
    el = el.parentElement;
  }
  if (!el) return null;
  const wordIndexAttr = el.getAttribute('data-word-index');
  const sourceIndexAttr = el.getAttribute('data-source-index');
  const sourceId = el.getAttribute('data-source-id');
  if (wordIndexAttr === null || sourceIndexAttr === null || !sourceId) return null;
  const wordIndex = Number(wordIndexAttr);
  const sourceIndex = Number(sourceIndexAttr);
  if (!Number.isInteger(wordIndex) || !Number.isInteger(sourceIndex)) return null;
  return { sourceId, sourceIndex, wordIndex };
}

/**
 * Orders two word coordinates so the lower one (by sourceIndex first,
 * then wordIndex) is `start`. Inputs may come in any order — typical
 * DOM selections give anchor != focus when drag direction is reversed.
 *
 * "Trim to actual selection": when the picker's loaded range covered
 * sources A–E but the user only highlighted words in B and D, the
 * resulting SelectedRange naturally starts at B and ends at D — there
 * is no need to walk back through A or E. The word spans are atomic, so
 * any DOM position inside a span resolves to that whole word.
 */
export function normalizeSelection(a: WordCoord, b: WordCoord): SelectedRange {
  if (
    a.sourceIndex < b.sourceIndex ||
    (a.sourceIndex === b.sourceIndex && a.wordIndex <= b.wordIndex)
  ) {
    return { start: a, end: b };
  }
  return { start: b, end: a };
}

/**
 * Given a live browser Selection and the picker's word-spans container,
 * returns the normalized snapped SelectedRange — or null when the
 * selection is empty, collapsed in a gap, or partially outside the
 * container. Callers should treat null as "no actionable selection".
 */
export function snapSelectionToWords(
  selection: Selection | null,
  container: HTMLElement,
): SelectedRange | null {
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) {
    return null;
  }
  const a = readWordCoordFromNode(range.startContainer);
  const b = readWordCoordFromNode(range.endContainer);
  if (!a || !b) return null;
  return normalizeSelection(a, b);
}

/**
 * Packages a normalized selection into the editor's CitationRange
 * shape. The bookIndex comes from the picker's loaded range (all words
 * in the picker share a single book by construction — task 4.1 enforces
 * "end must be in the same book as start").
 */
export function buildCitationRangeFromSelection(
  selection: SelectedRange,
  bookIndex: number,
): CitationRange {
  return {
    bookIndex,
    startSourceId: selection.start.sourceId,
    startSourceIndex: selection.start.sourceIndex,
    startWordIndex: selection.start.wordIndex,
    endSourceId: selection.end.sourceId,
    endSourceIndex: selection.end.sourceIndex,
    endWordIndex: selection.end.wordIndex,
  };
}
