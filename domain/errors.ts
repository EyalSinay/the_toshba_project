import type { JsonObject } from '@/domain/json';

export type AppErrorKind =
  'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'BAD_REQUEST' | 'VALIDATION_ERROR' | 'CONFLICT';

export interface AppErrorOptions {
  /** API error code; defaults to the kind. */
  code?: string;
  details?: JsonObject;
}

/**
 * An expected failure whose message is written for the user. The API layer maps
 * `kind` to an HTTP status; anything that is not an AppError becomes a 500 and
 * its message never leaves the server.
 */
export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly code: string;
  readonly details?: JsonObject;

  constructor(kind: AppErrorKind, message: string, options: AppErrorOptions = {}) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.code = options.code ?? kind;
    this.details = options.details;
  }
}

export const unauthorized = (message = 'יש להתחבר כדי לבצע פעולה זו') =>
  new AppError('UNAUTHORIZED', message);
export const forbidden = (message = 'אין לך הרשאה לבצע פעולה זו') =>
  new AppError('FORBIDDEN', message);
export const notFound = (message = 'הפריט לא נמצא') => new AppError('NOT_FOUND', message);
export const badRequest = (message: string) => new AppError('BAD_REQUEST', message);
export const invalid = (message: string, details?: JsonObject) =>
  new AppError('VALIDATION_ERROR', message, { details });
export const conflict = (message: string, options?: AppErrorOptions) =>
  new AppError('CONFLICT', message, options);
