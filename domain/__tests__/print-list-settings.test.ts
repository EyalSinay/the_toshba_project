import { describe, expect, it } from 'vitest';
import { orderArticles, readPrintListSettings } from '../print-list/settings';

const article = (id: string, created: number, updated: number) => ({
  id,
  createdAt: new Date(created),
  updatedAt: new Date(updated),
});
const articles = [article('a', 1, 9), article('b', 2, 7), article('c', 3, 8)];
const ids = (settings: Parameters<typeof orderArticles>[1]) =>
  orderArticles(articles, settings).map(({ id }) => id);

describe('the order of a print list', () => {
  it('is the chosen one, by creation or by last approval', () => {
    expect(ids({ articleIds: ['c', 'a', 'b'] })).toEqual(['c', 'a', 'b']);
    expect(ids({ articleIds: ['c', 'a', 'b'], ordering: 'creation' })).toEqual(['a', 'b', 'c']);
    expect(ids({ articleIds: ['c', 'a', 'b'], ordering: 'approval' })).toEqual(['b', 'c', 'a']);
  });
});

it('malformed stored settings read as an empty list', () => {
  expect(readPrintListSettings({ articleIds: 'a' })).toEqual({});
  expect(readPrintListSettings(null)).toEqual({});
});
