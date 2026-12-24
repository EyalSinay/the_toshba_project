import { describe, expect, it } from 'vitest';
import { assertTextUnchanged, textVersion } from '@/domain/revision/text-version';

const at = (iso: string) => ({ updatedAt: new Date(iso) });
const EARLY = at('2026-01-01T10:00:00.000Z');
const LATE = at('2026-01-01T11:00:00.000Z');

describe('textVersion', () => {
  it('follows the last change among the rows', () => {
    expect(textVersion(LATE, EARLY)).toBe('2026-01-01T11:00:00.000Z');
  });
});

describe('assertTextUnchanged', () => {
  it('accepts the version that was seen, or none', () => {
    expect(() => assertTextUnchanged(textVersion(EARLY), EARLY)).not.toThrow();
    expect(() => assertTextUnchanged(undefined, EARLY)).not.toThrow();
  });

  it('refuses when any of the rows changed since', () => {
    expect(() => assertTextUnchanged(textVersion(EARLY), EARLY, LATE)).toThrow('הטקסט השתנה');
  });
});
