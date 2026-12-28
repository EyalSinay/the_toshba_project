import { describe, it, expect } from 'vitest';
import { formatHebrewDate, formatHebrewDateTime } from '@/lib/hebrew-dates';

// Every time states its offset, so the tests do not depend on the machine's time zone.
describe('formatHebrewDate', () => {
  it('converts a known Gregorian date to the expected Hebrew date', () => {
    expect(formatHebrewDate(new Date('2026-05-17T12:00:00+03:00'))).toBe('א׳ בסיון תשפ״ו');
  });

  it('renders day 16 with gershayim as ט״ז (not יו)', () => {
    expect(formatHebrewDate(new Date('2026-07-01T12:00:00+03:00'))).toBe('ט״ז בתמוז תשפ״ו');
  });

  it('handles Adar II in leap years', () => {
    expect(formatHebrewDate(new Date('2024-03-14T12:00:00+02:00'))).toBe('ד׳ באדר ב׳ תשפ״ד');
  });

  it('accepts an ISO string equivalently to a Date', () => {
    const iso = '2026-05-17T09:00:00.000Z';
    expect(formatHebrewDate(iso)).toBe(formatHebrewDate(new Date(iso)));
  });

  it('uses the date in Israel when it is still the previous day in UTC', () => {
    expect(formatHebrewDate('2026-05-16T20:30:00.000Z')).toBe('כ״ט באייר תשפ״ו');
    expect(formatHebrewDate('2026-05-16T21:30:00.000Z')).toBe('א׳ בסיון תשפ״ו');
  });
});

describe('formatHebrewDateTime', () => {
  it('appends a Latin-digit HH:MM after a comma', () => {
    const date = new Date('2026-05-17T14:32:00+03:00');
    expect(formatHebrewDateTime(date)).toBe('א׳ בסיון תשפ״ו, 14:32');
  });
});
