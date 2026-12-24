/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  splitToWords,
  readWordCoordFromNode,
  normalizeSelection,
  snapSelectionToWords,
  buildCitationRangeFromSelection,
  type WordCoord,
} from '../word-range';

describe('splitToWords', () => {
  it('splits a normal sentence by single spaces', () => {
    expect(splitToWords('בראשית ברא אלהים')).toEqual(['בראשית', 'ברא', 'אלהים']);
  });

  it('keeps empty entries for leading/trailing/doubled spaces (stable indexing)', () => {
    expect(splitToWords(' שלום  עולם ')).toEqual(['', 'שלום', '', 'עולם', '']);
  });

  it('returns [""] for an empty string', () => {
    expect(splitToWords('')).toEqual(['']);
  });
});

describe('normalizeSelection', () => {
  const A: WordCoord = { sourceId: 'S1', sourceIndex: 0, wordIndex: 3 };
  const B: WordCoord = { sourceId: 'S1', sourceIndex: 0, wordIndex: 7 };
  const C: WordCoord = { sourceId: 'S2', sourceIndex: 1, wordIndex: 1 };

  it('keeps order when a <= b within the same source', () => {
    expect(normalizeSelection(A, B)).toEqual({ start: A, end: B });
  });

  it('swaps when a > b within the same source (reverse drag)', () => {
    expect(normalizeSelection(B, A)).toEqual({ start: A, end: B });
  });

  it('orders across sources by sourceIndex regardless of wordIndex magnitude', () => {
    expect(normalizeSelection(C, A)).toEqual({ start: A, end: C });
    expect(normalizeSelection(B, C)).toEqual({ start: B, end: C });
  });

  it('handles same-coord selection (start === end)', () => {
    expect(normalizeSelection(A, A)).toEqual({ start: A, end: A });
  });
});

describe('readWordCoordFromNode', () => {
  let container: HTMLElement;
  beforeEach(() => {
    container = document.createElement('div');
    container.innerHTML = `
      <span data-source-id="S1" data-source-index="0" data-word-index="0">בראשית</span>
      <span data-source-id="S1" data-source-index="0" data-word-index="1">ברא</span>
      <div class="spacer"></div>
      <span data-source-id="S2" data-source-index="1" data-word-index="0">והארץ</span>
    `;
    document.body.appendChild(container);
  });

  it('reads coordinates from a word span directly', () => {
    const span = container.querySelector('[data-word-index="1"]')!;
    expect(readWordCoordFromNode(span)).toEqual({
      sourceId: 'S1',
      sourceIndex: 0,
      wordIndex: 1,
    });
  });

  it('walks up from a text node inside the span', () => {
    const span = container.querySelector('[data-word-index="0"]')!;
    const textNode = span.firstChild!;
    expect(readWordCoordFromNode(textNode)).toEqual({
      sourceId: 'S1',
      sourceIndex: 0,
      wordIndex: 0,
    });
  });

  it('returns null when the node is in the spacer (no enclosing word span)', () => {
    const spacer = container.querySelector('.spacer')!;
    expect(readWordCoordFromNode(spacer)).toBeNull();
  });

  it('returns null for null input', () => {
    expect(readWordCoordFromNode(null)).toBeNull();
  });
});

describe('snapSelectionToWords', () => {
  let container: HTMLElement;
  let spans: HTMLElement[];
  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.innerHTML = `
      <span data-source-id="S1" data-source-index="0" data-word-index="0">בראשית</span>
      <span data-source-id="S1" data-source-index="0" data-word-index="1">ברא</span>
      <span data-source-id="S2" data-source-index="1" data-word-index="0">אלהים</span>
      <span data-source-id="S2" data-source-index="1" data-word-index="1">את</span>
    `;
    document.body.appendChild(container);
    spans = Array.from(container.querySelectorAll('[data-word-index]'));
  });

  function selectFromTo(startSpan: Element, endSpan: Element) {
    const range = document.createRange();
    range.setStart(startSpan.firstChild!, 0);
    range.setEnd(endSpan.firstChild!, endSpan.textContent!.length);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection;
  }

  it('returns the normalized range for a same-source two-word selection', () => {
    const sel = selectFromTo(spans[0], spans[1]);
    expect(snapSelectionToWords(sel, container)).toEqual({
      start: { sourceId: 'S1', sourceIndex: 0, wordIndex: 0 },
      end: { sourceId: 'S1', sourceIndex: 0, wordIndex: 1 },
    });
  });

  it('returns the cross-source range when dragging across sources', () => {
    const sel = selectFromTo(spans[1], spans[2]);
    expect(snapSelectionToWords(sel, container)).toEqual({
      start: { sourceId: 'S1', sourceIndex: 0, wordIndex: 1 },
      end: { sourceId: 'S2', sourceIndex: 1, wordIndex: 0 },
    });
  });

  it('snaps a mid-word DOM offset to the whole word (no sub-word selection possible)', () => {
    const range = document.createRange();
    // Anchor in the middle of "בראשית" (offset 3), focus in the middle of "אלהים" (offset 2).
    range.setStart(spans[0].firstChild!, 3);
    range.setEnd(spans[2].firstChild!, 2);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    expect(snapSelectionToWords(selection, container)).toEqual({
      start: { sourceId: 'S1', sourceIndex: 0, wordIndex: 0 },
      end: { sourceId: 'S2', sourceIndex: 1, wordIndex: 0 },
    });
  });

  it('returns null when the selection is empty', () => {
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    expect(snapSelectionToWords(selection, container)).toBeNull();
  });

  it('returns null when the selection is outside the container', () => {
    const outside = document.createElement('span');
    outside.setAttribute('data-source-id', 'X');
    outside.setAttribute('data-source-index', '99');
    outside.setAttribute('data-word-index', '0');
    outside.textContent = 'outside';
    document.body.appendChild(outside);

    const range = document.createRange();
    range.selectNodeContents(outside);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    expect(snapSelectionToWords(selection, container)).toBeNull();
  });

  it('normalizes a reverse-direction selection (right-to-left drag)', () => {
    // Start at the END of the document, end at the START — anchor > focus.
    const range = document.createRange();
    range.setStart(spans[2].firstChild!, 0);
    range.setEnd(spans[2].firstChild!, spans[2].textContent!.length);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    // Then use selection.extend to flip direction.
    selection.extend(spans[0].firstChild!, 0);

    const snapped = snapSelectionToWords(selection, container);
    // After normalization, start should be the lower coord (S1/0) and end
    // should be the higher coord (S2/0), regardless of drag direction.
    expect(snapped?.start).toEqual({ sourceId: 'S1', sourceIndex: 0, wordIndex: 0 });
    expect(snapped?.end).toEqual({ sourceId: 'S2', sourceIndex: 1, wordIndex: 0 });
  });
});

describe('buildCitationRangeFromSelection', () => {
  it('packages a SelectedRange into a CitationRange tuple', () => {
    const selection = {
      start: { sourceId: 'S1', sourceIndex: 0, wordIndex: 2 },
      end: { sourceId: 'S3', sourceIndex: 2, wordIndex: 4 },
    };
    expect(buildCitationRangeFromSelection(selection, 12000)).toEqual({
      bookIndex: 12000,
      startSourceId: 'S1',
      startSourceIndex: 0,
      startWordIndex: 2,
      endSourceId: 'S3',
      endSourceIndex: 2,
      endWordIndex: 4,
    });
  });

  it('trims an over-broad picker range automatically (selection drives the boundaries)', () => {
    // Picker loaded sources S1..S5; user only selected words in S2..S4.
    // The SelectedRange reflects that already — buildCitationRange... just
    // packages it without re-checking the original picker range.
    const selection = {
      start: { sourceId: 'S2', sourceIndex: 1, wordIndex: 0 },
      end: { sourceId: 'S4', sourceIndex: 3, wordIndex: 7 },
    };
    const out = buildCitationRangeFromSelection(selection, 5);
    expect(out.startSourceId).toBe('S2');
    expect(out.endSourceId).toBe('S4');
  });
});
