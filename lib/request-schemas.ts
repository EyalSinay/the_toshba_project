import { z } from 'zod';
import { documentSchema, noteSchema, snapshotSchema, titleSchema } from '@/domain/content/document';

export const idSchema = z.string().min(1).max(200);

export const userStatusSchema = z.enum(['PendingVerification', 'VerifiedUser']);
export const userRoleSchema = z.enum(['User', 'Moderator', 'Senior', 'Admin']);

/** `version`: the text the user saw, as `textVersion` names it. */
export const textDecisionSchema = z.object({ version: z.iso.datetime().optional() });
export const rejectionSchema = z.object({ note: noteSchema.optional() });
export const mergeSchema = z.object({ victimId: idSchema, winnerId: idSchema });
export const tagTextSchema = z.object({
  text: z.string().trim().min(1, 'יש להזין טקסט').max(200, 'הטקסט ארוך מדי (עד 200 תווים)'),
});

export const viewNameSchema = z
  .string()
  .trim()
  .min(1, 'יש להזין שם לתצוגה')
  .max(80, 'השם ארוך מדי (עד 80 תווים)');

const clusterFields = {
  title: z.string().trim().min(1, 'יש להזין שם למקבץ').max(200, 'השם ארוך מדי (עד 200 תווים)'),
  introduction: z.string().trim().max(5_000, 'ההקדמה ארוכה מדי (עד 5,000 תווים)'),
  visibility: z.enum(['Private', 'Shared', 'Public']),
};

export const createClusterSchema = z.object({
  title: clusterFields.title,
  introduction: clusterFields.introduction.optional(),
  visibility: clusterFields.visibility.optional(),
});

export const updateClusterSchema = z.object({
  title: clusterFields.title.optional(),
  introduction: clusterFields.introduction.nullable().optional(),
  visibility: clusterFields.visibility.optional(),
  accessUserIds: z.array(idSchema).max(500, 'ניתן לשתף עם עד 500 משתמשים').optional(),
});

export const minorChangeSchema = z.object({
  title: titleSchema.optional(),
  content: documentSchema.optional(),
  snapshotData: snapshotSchema.optional(),
  message: noteSchema.optional(),
});

const MAX_SEARCH_LENGTH = 200;

/** The `search` query parameter, or undefined when it is missing or blank. */
export function searchParam(url: URL): string | undefined {
  return url.searchParams.get('search')?.trim().slice(0, MAX_SEARCH_LENGTH) || undefined;
}
