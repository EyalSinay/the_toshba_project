import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { findRevisionById } from '@/db/revision-repository';
import { isEditableStatus } from '@/domain/revision/editing';
import { getCurrentUser } from '@/lib/auth-utils';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { getImageStatusMap } from '@/lib/image-status-map';
import { revisionPath } from '@/lib/revision-paths';
import { ContentRenderer } from '@/ui/components/content-renderer';
import { DocumentLayout, SnapshotTags } from '@/ui/components/document-layout';
import { EditRevisionButton } from '@/ui/components/edit-revision-button';
import { Page } from '@/ui/components/page';
import { PendingRevisionPanel } from '@/ui/components/pending-revision-panel';
import { RevisionImages } from '@/ui/components/revision-images';
import { StatusBadge } from '@/ui/components/status-badge';
import { ContentSidebar } from '@/ui/components/tiptap-editor/content-sidebar';

export const metadata: Metadata = { title: 'מאמר מוצע' };

export default async function RevisionPage({
  params,
}: {
  params: Promise<{ revisionId: string }>;
}) {
  const { revisionId } = await params;
  const [revision, viewer] = await Promise.all([findRevisionById(revisionId), getCurrentUser()]);
  if (!revision) notFound();
  const isOwner = viewer?.id === revision.createdByUserId;
  if (revision.status === 'Draft' && !isOwner) notFound();
  if (revision.article) redirect(revisionPath(revision));

  return (
    <Page
      width="wide"
      title={revision.title || '(ללא שם)'}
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
          {isOwner && isEditableStatus(revision.status) && (
            <EditRevisionButton revisionId={revision.id} articleSlug={null} />
          )}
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
        {isOwner && <RevisionImages revisionId={revision.id} viewerId={viewer.id} />}
        <PendingRevisionPanel revision={revision} viewer={viewer} />
      </DocumentLayout>
    </Page>
  );
}
