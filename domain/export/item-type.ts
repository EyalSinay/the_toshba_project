/**
 * Bumped whenever the files of items that didn't change would come out
 * different, so that every workspace downloads them all again.
 */
export const EXPORT_VERSION = 1;

/** The `type` of an exported item, in the API and in the fields of its file. */
export const EXPORT_ITEM_TYPES = [
  'article',
  'revision',
  'opinion',
  'cluster',
  'topic',
  'sage',
  'print-list',
  'source-book',
] as const;

export type ExportItemType = (typeof EXPORT_ITEM_TYPES)[number];

/** A book has no id, so its id here is its name. */
export interface ExportItemRef {
  type: ExportItemType;
  id: string;
}

export function itemKey({ type, id }: ExportItemRef): string {
  return `${type}:${id}`;
}
