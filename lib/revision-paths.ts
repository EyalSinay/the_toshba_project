interface RevisionLocation {
  id: string;
  article: { slug: string } | null;
}

/** A revision of an existing article lives under it; a new article's has its own page. */
export function revisionPath({ id, article }: RevisionLocation): string {
  return article ? `/articles/${article.slug}/propose/${id}` : `/revisions/${id}`;
}

/**
 * - `normal` edits a draft.
 * - `mcr` edits the minor-change request of a pending revision, or starts one.
 */
export type EditorMode = 'normal' | 'mcr';

export function revisionEditPath(revision: RevisionLocation, mode: EditorMode = 'normal'): string {
  const path = `${revisionPath(revision)}/edit`;
  return mode === 'mcr' ? `${path}?mode=mcr` : path;
}
