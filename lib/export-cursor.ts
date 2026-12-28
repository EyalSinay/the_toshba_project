import { z } from 'zod';
import type { ExportCursor } from '@/application/export/export-changes';
import { badRequest } from '@/domain/errors';
import { EXPORT_ITEM_TYPES } from '@/domain/export/item-type';

const date = z.iso.datetime().transform((value) => new Date(value));
const cursorSchema = z.object({
  since: date.nullable(),
  until: date,
  after: z.object({
    type: z.enum(EXPORT_ITEM_TYPES),
    id: z.string().min(1).max(1_000),
    changedAt: date,
  }),
});

export function encodeExportCursor(cursor: ExportCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeExportCursor(value: string): ExportCursor {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(value, 'base64url').toString()));
  } catch {
    throw badRequest('ערך לא תקין בפרמטר cursor');
  }
}
