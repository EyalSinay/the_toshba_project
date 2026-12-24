import { conflict } from '@/domain/errors';

interface Updatable {
  updatedAt: Date;
}

/** Names the text a page shows, so that a decision on it can be tied to it. */
export function textVersion(...rows: Updatable[]): string {
  return new Date(Math.max(...rows.map((row) => row.updatedAt.getTime()))).toISOString();
}

/** Refuses a decision that was made on a text that has changed since. */
export function assertTextUnchanged(seenVersion: string | undefined, ...rows: Updatable[]): void {
  if (seenVersion !== undefined && seenVersion !== textVersion(...rows)) {
    throw conflict('הטקסט השתנה מאז שהדף נפתח. יש לרענן את הדף ולקרוא אותו שוב');
  }
}
