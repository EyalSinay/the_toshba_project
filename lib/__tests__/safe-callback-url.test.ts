import { expect, it } from 'vitest';
import { safeCallbackUrl } from '../safe-callback-url';

it.each(['/drafts', '/revisions/1/edit?mode=mcr#top'])('keeps %s', (url) => {
  expect(safeCallbackUrl(url)).toBe(url);
});

it.each([
  undefined,
  '',
  'https://example.org',
  '//example.org',
  '/\\example.org',
  '/\t/example.org',
  '/\n/example.org',
  'javascript:alert(1)',
  'drafts',
])('replaces %j with the articles page', (url) => {
  expect(safeCallbackUrl(url)).toBe('/articles');
});
