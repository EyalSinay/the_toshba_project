import { describe, expect, it } from 'vitest';
import { createSourceCatalog, type Source } from '../source/catalog';

const source = (id: string, book: string, label: string, bookIndex: number, sourceIndex: number) =>
  ({ id, book, label, path: id, bookIndex, sourceIndex }) satisfies Source;

const catalog = createSourceCatalog([
  source('g1', 'בראשית', 'בראשית א׳:א׳', 0, 0),
  source('g2', 'בראשית', 'בראשית א׳:ב׳', 0, 1),
  source('g3', 'בראשית', 'בראשית א׳:ג׳', 0, 2),
  source('r1', 'רש״י על בראשית', 'רש״י א׳:א׳', 1, 0),
]);
const ids = (sources: Source[]) => sources.map(({ id }) => id);

describe('the source catalog', () => {
  it('finds sources by label or by book, in catalog order', () => {
    expect(ids(catalog.search('בראשית', 50))).toEqual(['g1', 'g2', 'g3', 'r1']);
    expect(ids(catalog.search('א׳:ב', 50))).toEqual(['g2']);
    expect(catalog.search('שמות', 50)).toEqual([]);
  });

  it('finds them with either kind of quotation marks, and spaces around', () => {
    expect(ids(catalog.search(` רש"י א':א' `, 50))).toEqual(['r1']);
  });

  it('returns no more than asked, and the first ones for no text', () => {
    expect(ids(catalog.search('', 2))).toEqual(['g1', 'g2']);
  });

  it('returns a range of one book, with both its ends', () => {
    const range = { bookIndex: 0, startSourceIndex: 1, endSourceIndex: 2 };
    expect(ids(catalog.inRange(range))).toEqual(['g2', 'g3']);
    expect(ids(catalog.inRange({ ...range, endSourceIndex: 1 }))).toEqual(['g2']);
    expect(catalog.inRange({ ...range, bookIndex: 7 })).toEqual([]);
  });
});
