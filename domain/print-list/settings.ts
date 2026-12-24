import { z } from 'zod';

export const PRINT_ORDERINGS = ['custom', 'creation', 'approval'] as const;

export const printListSettingsSchema = z.object({
  includeExplanations: z.boolean().optional(),
  includeClusters: z.boolean().optional(),
  articleIds: z.array(z.string().min(1).max(200)).max(500, 'ניתן לבחור עד 500 מאמרים').optional(),
  ordering: z.enum(PRINT_ORDERINGS).optional(),
});

export type PrintListSettings = z.infer<typeof printListSettingsSchema>;

/** Reads stored settings; anything malformed falls back to an empty list. */
export function readPrintListSettings(stored: unknown): PrintListSettings {
  const parsed = printListSettingsSchema.safeParse(stored);
  return parsed.success ? parsed.data : {};
}

interface OrderableArticle {
  id: string;
  createdAt: Date;
  /** Moves only when a new revision becomes current, i.e. the last approval. */
  updatedAt: Date;
}

export function orderArticles<T extends OrderableArticle>(
  articles: T[],
  { ordering = 'custom', articleIds = [] }: PrintListSettings,
): T[] {
  if (ordering === 'creation') {
    return articles.toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
  if (ordering === 'approval') {
    return articles.toSorted((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime());
  }
  const position = new Map(articleIds.map((id, index) => [id, index]));
  return articles.toSorted((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
}
