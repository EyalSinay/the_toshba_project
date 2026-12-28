import { describe, expect, it } from 'vitest';
import { collectImageUsages, documentSchema } from '../content/document';

const image = (src?: string) => ({
  type: 'doc',
  content: [{ type: 'uploadedImage', attrs: { imageId: 'i1', src } }],
});
const isValid = (value: unknown) => documentSchema.safeParse(value).success;

describe('documents from the browser', () => {
  it('are accepted with text and uploaded images', () => {
    expect(isValid({})).toBe(true);
    expect(isValid(image('/uploads/images/a-1.png'))).toBe(true);
  });

  it.each([
    'https://example.org/track.png',
    '//example.org/a.png',
    '/uploads/images/../../secret.png',
    '/uploads/images/a.svg',
    'javascript:alert(1)',
    undefined,
  ])('are refused with an image from %s', (src) => {
    expect(isValid(image(src))).toBe(false);
  });

  it('are refused when they are not a document', () => {
    for (const value of [null, [], 'text', { content: 'text' }, { content: [null] }]) {
      expect(isValid(value)).toBe(false);
    }
  });

  it.each([null, 'text', []])('are refused when the attributes of a node are %j', (attrs) => {
    expect(isValid({ type: 'doc', content: [{ type: 'sourceCitation', attrs }] })).toBe(false);
  });

  it('are refused when nested too deeply', () => {
    let node: object = { type: 'text' };
    for (let i = 0; i < 200; i++) node = { type: 'blockquote', content: [node] };
    expect(isValid(node)).toBe(false);
  });

  it('report the images they show', () => {
    expect(collectImageUsages(image('/uploads/images/a.png'))).toEqual([
      { imageId: 'i1', src: '/uploads/images/a.png' },
    ]);
  });
});
