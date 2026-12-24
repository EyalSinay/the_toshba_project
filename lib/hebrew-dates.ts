import { HDate, Locale, gematriya } from '@hebcal/core';

// Fixed, so the server and every browser render the same date.
const TIME_ZONE = 'Asia/Jerusalem';

const datePartsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const timeFormat = new Intl.DateTimeFormat('he-IL', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

function toHebrewDate(date: Date): HDate {
  const [year, month, day] = datePartsFormat.format(date).split('-').map(Number);
  return new HDate(new Date(year, month - 1, day));
}

export function formatHebrewDate(input: Date | string): string {
  const date = toHebrewDate(new Date(input));
  const month = Locale.gettext(date.getMonthName(), 'he-x-NoNikud');
  return `${gematriya(date.getDate())} ב${month} ${gematriya(date.getFullYear())}`;
}

export function formatHebrewDateTime(input: Date | string): string {
  return `${formatHebrewDate(input)}, ${timeFormat.format(new Date(input))}`;
}
