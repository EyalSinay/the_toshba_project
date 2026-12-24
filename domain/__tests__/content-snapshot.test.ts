import { describe, expect, it } from 'vitest';
import type { CitationRange } from '../content/citation';
import {
  citationNumbersByKey,
  mergeSnapshots,
  missingSourceNotes,
  snapshotOfContent,
  splitSnapshot,
} from '../content/snapshot';

const range = (verse: number, words: [number, number]): CitationRange => ({
  bookIndex: 0,
  startSourceId: `v${verse}`,
  startSourceIndex: verse,
  startWordIndex: words[0],
  endSourceId: `v${verse}`,
  endSourceIndex: verse,
  endWordIndex: words[1],
});
const cite = (verse: number, words: [number, number]) => ({
  type: 'sourceCitation',
  attrs: { ...range(verse, words) },
});
const missing = (missingText: string) => ({ type: 'sourceCitation', attrs: { missingText } });
const topic = (id: string) => ({
  type: 'topicMark',
  attrs: { topicId: id, topicText: `נושא ${id}` },
});
const doc = (...content: object[]) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content }],
});

const SOURCES = new Map([
  ['v1', { label: 'בראשית א׳:א׳', book: 'בראשית' }],
  ['v2', { label: 'בראשית א׳:ב׳', book: 'בראשית' }],
]);

describe('citation numbers', () => {
  it('follow the text, reuse the number of a repeated range and count missing sources', () => {
    const content = doc(cite(1, [0, 2]), missing('כתב יד'), cite(1, [0, 2]), cite(2, [0, 1]));
    expect([...citationNumbersByKey(content).values()]).toEqual([1, 3]);
    expect(missingSourceNotes(content)).toEqual([{ number: 2, text: 'כתב יד' }]);
  });

  it('tell apart two ranges of words in the same source', () => {
    expect(citationNumbersByKey(doc(cite(1, [0, 2]), cite(1, [3, 4]))).size).toBe(2);
  });
});

describe('the snapshot of a text', () => {
  it('lists everything it mentions once', () => {
    const { topicsSnapshot, sourcesSnapshot } = snapshotOfContent(
      doc(topic('a'), topic('a'), cite(1, [0, 2]), cite(1, [0, 2])),
      SOURCES,
    );
    expect(topicsSnapshot).toEqual([{ id: 'a', text: 'נושא a' }]);
    expect(sourcesSnapshot).toHaveLength(1);
    expect(sourcesSnapshot[0]).toMatchObject({ label: 'בראשית א׳:א׳', book: 'בראשית' });
  });

  it('is empty for a document that was never written', () => {
    expect(snapshotOfContent({}, SOURCES).topicsSnapshot).toEqual([]);
    expect(snapshotOfContent(null, SOURCES).sourcesSnapshot).toEqual([]);
  });

  it('separates what is in the text from what is only attached', () => {
    const content = doc(topic('a'));
    const inText = snapshotOfContent(content, SOURCES);
    const attached = { ...inText, topicsSnapshot: [{ id: 'b', text: 'רקע' }] };
    const { body, abstract } = splitSnapshot(mergeSnapshots(inText, attached), content);
    expect(body.topicsSnapshot.map(({ id }) => id)).toEqual(['a']);
    expect(abstract.topicsSnapshot.map(({ id }) => id)).toEqual(['b']);
  });
});
