import { describe, it, expect } from 'vitest';
import { buildSourceRangeLabel } from '../content/source-range-label';

describe('buildSourceRangeLabel', () => {
  it('returns the start label unchanged when start === end (single source)', () => {
    expect(buildSourceRangeLabel('בראשית א׳:א׳', 'בראשית א׳:א׳')).toBe('בראשית א׳:א׳');
  });

  it('collapses two verses in the same chapter to a chapter-suffix range', () => {
    expect(buildSourceRangeLabel('בראשית א׳:א׳', 'בראשית א׳:ג׳')).toBe('בראשית א׳:א׳-ג׳');
  });

  it('preserves the chapter on both sides when the range crosses chapters', () => {
    expect(buildSourceRangeLabel('בראשית א׳:כט', 'בראשית ב׳:ה׳')).toBe('בראשית א׳:כט-ב׳:ה׳');
  });

  it('keeps the multi-word book prefix on a same-chapter range', () => {
    expect(buildSourceRangeLabel('תלמוד בבלי ברכות ב׳:א׳', 'תלמוד בבלי ברכות ב׳:ב׳')).toBe(
      'תלמוד בבלי ברכות ב׳:א׳-ב׳',
    );
  });

  it('keeps the multi-word book prefix on a cross-chapter range', () => {
    expect(buildSourceRangeLabel('שלחן ערוך אורח חיים א׳:א׳', 'שלחן ערוך אורח חיים ב׳:ב׳')).toBe(
      'שלחן ערוך אורח חיים א׳:א׳-ב׳:ב׳',
    );
  });

  it('handles ranges that span amudim (Talmud daf-letter form)', () => {
    expect(buildSourceRangeLabel('תלמוד בבלי ברכות ב׳:א', 'תלמוד בבלי ברכות ב׳:ב')).toBe(
      'תלמוד בבלי ברכות ב׳:א-ב',
    );
  });

  it('handles a range with no shared characters by returning start-end joined', () => {
    expect(buildSourceRangeLabel('א', 'ב')).toBe('א-ב');
  });
});
