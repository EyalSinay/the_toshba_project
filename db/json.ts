import type { Prisma } from './generated/prisma/client';

/**
 * Prisma knows only that a column holds JSON. What the app writes there is
 * checked before it is stored, so a read names its type instead of checking it
 * again: documents are long, and every page reads them.
 */
export function fromJson<T>(value: Prisma.JsonValue): T {
  return value as T;
}

export function toJson(value: object): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}
