import { redirect } from 'next/navigation';
import { loadEditorData } from '@/application/revision/load-editor-data';
import { getCurrentUser } from '@/lib/auth-utils';
import { revisionEditPath, revisionPath, type EditorMode } from '@/lib/revision-paths';
import { Page } from './page';
import { RevisionEditor } from './revision-editor';

interface RevisionEditPageProps {
  revisionId: string;
  /** Slug in the address; null on the address of a new article's revision. */
  slug: string | null;
  mode?: string;
}

const TITLES = {
  mcr: 'בקשה לשינוי מינורי',
  update: 'עריכת הצעת עדכון',
  draft: 'עריכת טיוטה',
};

/** Shared by the two edit addresses: under an article, and of a new article. */
export async function RevisionEditPage({ revisionId, slug, mode: rawMode }: RevisionEditPageProps) {
  const mode: EditorMode = rawMode === 'mcr' ? 'mcr' : 'normal';

  const viewer = await getCurrentUser();
  if (!viewer) {
    const target = revisionEditPath({ id: revisionId, article: slug ? { slug } : null }, mode);
    redirect(`/login?callbackUrl=${encodeURIComponent(target)}`);
  }

  const data = await loadEditorData(revisionId, viewer, mode);
  // The revision page says why it can't be edited, or that it doesn't exist.
  if (!data) redirect(`/revisions/${revisionId}`);
  if ((data.revision.article?.slug ?? null) !== slug) {
    redirect(revisionEditPath(data.revision, mode));
  }

  return (
    <Page width="wide" title={mode === 'mcr' ? TITLES.mcr : slug ? TITLES.update : TITLES.draft}>
      <RevisionEditor
        data={data}
        mode={mode}
        viewPath={revisionPath(data.revision)}
        afterDeletePath={slug ? `/articles/${slug}` : '/articles'}
      />
    </Page>
  );
}
