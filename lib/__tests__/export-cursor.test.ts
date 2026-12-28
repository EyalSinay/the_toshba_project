import { describe, expect, it } from 'vitest';
import { decodeExportCursor, encodeExportCursor } from '../export-cursor';

const until = new Date('2026-12-28T10:00:00.123Z');
const cursor = {
  since: null,
  until,
  after: { type: 'source-book' as const, id: 'בראשית', changedAt: until },
};

describe('the export cursor', () => {
  it('comes back as it was', () => {
    expect(decodeExportCursor(encodeExportCursor(cursor))).toEqual(cursor);
  });

  it('is refused when it was not made here', () => {
    const forged = Buffer.from('{"since":null}').toString('base64url');
    for (const value of ['x', forged]) {
      expect(() => decodeExportCursor(value)).toThrow('cursor');
    }
  });
});
