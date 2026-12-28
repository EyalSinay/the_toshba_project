import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findArticleBySlug } from '@/db/article-repository';
import { findRevisionById } from '@/db/revision-repository';
import { isEditableStatus } from '@/domain/revision/editing';
import { getCurrentUser } from '@/lib/auth-utils';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { getImageStatusMap } from '@/lib/image-status-map';
import { DocumentLayout, SnapshotTags } from '@/ui/components/document-layout';
import { EditRevisionButton } from '@/ui/components/edit-revision-button';
import { Page } from '@/ui/components/page';
import { PendingRevisionPanel } from '@/ui/components/pending-revision-panel';
import { RevisionComparison } from '@/ui/components/revision-comparison';
import { RevisionImages } from '@/ui/components/revision-images';
import { StatusBadge } from '@/ui/components/status-badge';
import { ContentSidebar } from '@/ui/components/tiptap-editor/content-sidebar';

export const metadata: Metadata = { title: 'הצעת עדכון' };

export default async function ProposedRevisionPage({
  params,
}: {
  params: Promise<{ slug: string; revisionId: string }>;
}) {
  const { slug, revisionId } = await params;
  const [article, revision, viewer] = await Promise.all([
    findArticleBySlug(slug),
    findRevisionById(revisionId),
    getCurrentUser(),
  ]);
  if (!article || revision?.articleId !== article.id) notFound();
  const isOwner = viewer?.id === revision.createdByUserId;
  if (revision.status === 'Draft' && !isOwner) notFound();

  const current = article.currentRevisionId
    ? await findRevisionById(article.currentRevisionId)
    : null;
  const [proposedImages, currentImages] = await Promise.all([
    getImageStatusMap(revision.content),
    getImageStatusMap(current?.content ?? {}),
  ]);

  return (
    <Page
      width="wide"
      title={revision.title}
      subtitle={
        <>
          <p>
            הוצע על ידי {revision.createdBy.name} · {formatHebrewDate(revision.createdAt)}
          </p>
          <SnapshotTags snapshot={revision.snapshot} />
        </>
      }
      actions={
        <>
          <Link href={`/articles/${slug}`} className="link text-sm">
            חזרה למאמר
          </Link>
          <StatusBadge type="requestStatus" value={revision.status} />
          {isOwner && isEditableStatus(revision.status) && (
            <EditRevisionButton
              revisionId={revision.id}
              articleSlug={revision.article?.slug ?? null}
            />
          )}
        </>
      }
    >
      <DocumentLayout
        sidebar={<ContentSidebar snapshot={revision.snapshot} content={revision.content} />}
      >
        {revision.status === 'Obsolete' && (
          <p className="alert alert-warning mb-4">
            הגרסה הזאת התיישנה, כי הצעה מתחרה אושרה. לא ניתן לערוך אותה.
          </p>
        )}
        <RevisionComparison
          current={
            current && {
              title: current.title,
              content: current.content,
              isOwner: viewer?.id === current.createdByUserId,
              imageStatuses: currentImages,
            }
          }
          proposed={{
            title: revision.title,
            content: revision.content,
            isOwner,
            imageStatuses: proposedImages,
          }}
        />
        {isOwner && <RevisionImages revisionId={revision.id} viewerId={viewer.id} />}
        <PendingRevisionPanel revision={revision} viewer={viewer} />
      </DocumentLayout>
    </Page>
  );
}
