import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findRevisionById } from '@/db/revision-repository';
import { getCurrentUser } from '@/lib/auth-utils';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { getImageStatusMap } from '@/lib/image-status-map';
import { ContentRenderer } from '@/ui/components/content-renderer';
import { DocumentLayout, SnapshotTags } from '@/ui/components/document-layout';
import { Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';
import { ContentSidebar } from '@/ui/components/tiptap-editor/content-sidebar';

export const metadata: Metadata = { title: 'גרסה קודמת' };

export default async function HistoricalRevisionPage({
  params,
}: {
  params: Promise<{ slug: string; revisionId: string }>;
}) {
  const { slug, revisionId } = await params;
  const [revision, viewer] = await Promise.all([findRevisionById(revisionId), getCurrentUser()]);
  if (revision?.article?.slug !== slug) notFound();
  const isOwner = viewer?.id === revision.createdByUserId;
  if (revision.status === 'Draft' && !isOwner) notFound();

  return (
    <Page
      width="wide"
      title={<span className="font-serif text-4xl">{revision.title}</span>}
      subtitle={
        <>
          <p>
            {revision.createdBy.name} · {formatHebrewDate(revision.createdAt)}
          </p>
          <SnapshotTags snapshot={revision.snapshot} />
        </>
      }
      actions={
        <>
          <StatusBadge type="requestStatus" value={revision.status} />
          <Link href={`/articles/${slug}/revisions`} className="link text-sm">
            היסטוריית גרסאות
          </Link>
        </>
      }
    >
      <DocumentLayout
        sidebar={<ContentSidebar snapshot={revision.snapshot} content={revision.content} />}
      >
        <article className="card p-6 sm:p-8">
          <ContentRenderer
            content={revision.content}
            isOwner={isOwner}
            imageStatuses={await getImageStatusMap(revision.content)}
          />
        </article>
      </DocumentLayout>
    </Page>
  );
}
