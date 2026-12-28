import { z } from 'zod';
import type { JsonObject } from '@/domain/json';

/**
 * Shape and size limits for rich-text documents and their snapshots. The JSON
 * comes from the browser and is later rendered for other users and queried as
 * JSONB, so it is checked before it is stored.
 */

export interface ContentMark {
  type: string;
  attrs?: JsonObject;
}

export interface ContentNode {
  type?: string;
  attrs?: JsonObject;
  content?: ContentNode[];
  text?: string;
  marks?: ContentMark[];
}

const MAX_NODES = 50_000;
const MAX_DEPTH = 100;
const MAX_JSON_LENGTH = 4_000_000;
const UPLOADED_IMAGE_SRC = /^\/uploads\/images\/[\w-]+\.(?:jpg|png|webp|gif)$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Returns a description of the first problem, or null for a storable document. */
export function findDocumentProblem(document: unknown): string | null {
  if (!isPlainObject(document)) return 'מבנה התוכן אינו תקין';

  const pending: Array<{ node: unknown; depth: number }> = [{ node: document, depth: 0 }];
  let visited = 0;
  while (pending.length > 0) {
    const { node, depth } = pending.pop()!;
    if (++visited > MAX_NODES) return 'התוכן ארוך מדי';
    if (depth > MAX_DEPTH) return 'מבנה התוכן מקונן מדי';
    if (!isPlainObject(node)) return 'מבנה התוכן אינו תקין';

    const { type, attrs, content } = node;
    if (type !== undefined && typeof type !== 'string') return 'מבנה התוכן אינו תקין';
    if (attrs !== undefined && !isPlainObject(attrs)) return 'מבנה התוכן אינו תקין';
    if (type === 'uploadedImage') {
      const src = attrs?.src;
      if (typeof src !== 'string' || !UPLOADED_IMAGE_SRC.test(src)) {
        return 'התוכן כולל תמונה ממקור לא מורשה';
      }
    }
    if (content === undefined) continue;
    if (!Array.isArray(content)) return 'מבנה התוכן אינו תקין';
    for (const child of content) pending.push({ node: child, depth: depth + 1 });
  }

  if (JSON.stringify(document).length > MAX_JSON_LENGTH) return 'התוכן ארוך מדי';
  return null;
}

export const documentSchema = z.custom<ContentNode>().superRefine((value, context) => {
  const problem = findDocumentProblem(value);
  if (problem) context.addIssue({ code: 'custom', message: problem });
});

const MAX_ENTRIES = 5_000;
const idSchema = z.string().min(1).max(200);
const textSchema = z.string().max(1_000);
/** The largest value a database integer holds. */
const MAX_INTEGER = 2_147_483_647;
const indexSchema = z.number().int().min(0).max(MAX_INTEGER);

const tagSchema = z.object({ id: idSchema, text: textSchema });
const sourceSchema = z.object({
  id: z.string().min(1).max(500),
  label: textSchema,
  book: textSchema,
  bookIndex: indexSchema,
  startSourceId: idSchema,
  startSourceIndex: indexSchema,
  startWordIndex: indexSchema,
  endSourceId: idSchema,
  endSourceIndex: indexSchema,
  endWordIndex: indexSchema,
});
const referenceSchema = z.object({ articleId: idSchema, slug: textSchema, title: textSchema });

export const snapshotSchema = z.object({
  sourcesSnapshot: z.array(sourceSchema).max(MAX_ENTRIES).optional(),
  topicsSnapshot: z.array(tagSchema).max(MAX_ENTRIES).optional(),
  sagesSnapshot: z.array(tagSchema).max(MAX_ENTRIES).optional(),
  referencesSnapshot: z.array(referenceSchema).max(MAX_ENTRIES).optional(),
  contentLength: indexSchema.optional(),
});

export const titleSchema = z
  .string()
  .trim()
  .min(1, 'יש להזין כותרת')
  .max(300, 'הכותרת ארוכה מדי (עד 300 תווים)');

/** Free text attached to an action: a rejection note, a request message. */
export const noteSchema = z.string().trim().max(2_000, 'הטקסט ארוך מדי (עד 2,000 תווים)');

export interface ImageUsage {
  imageId: string;
  src: string;
}

export function collectImageUsages(document: ContentNode): ImageUsage[] {
  const usages: ImageUsage[] = [];
  const pending = [document];
  while (pending.length > 0) {
    const { type, attrs, content } = pending.pop()!;
    if (type === 'uploadedImage' && attrs) {
      const { imageId, src } = attrs;
      if (typeof imageId === 'string' && imageId && typeof src === 'string') {
        usages.push({ imageId, src });
      }
    }
    if (content) pending.push(...content);
  }
  return usages;
}
