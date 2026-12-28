import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { canViewOpinionResponse } from '@/application/opinion/can-view-response';
import { findArticleBySlug } from '@/db/article-repository';
import { findResponseById } from '@/db/opinion-repository';
import { findSourcesByIds } from '@/db/source-repository';
import { citedSourceIds, snapshotOfContent } from '@/domain/content/snapshot';
import type { ClusterVisibility } from '@/domain/types';
import { getCurrentUser } from '@/lib/auth-utils';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { ContentRenderer } from '@/ui/components/content-renderer';
import { DocumentLayout } from '@/ui/components/document-layout';
import { OpinionAgreements } from '@/ui/components/opinion-agreements';
import { OpinionViewActions } from '@/ui/components/opinion-view-actions';
import { OutdatedNote } from '@/ui/components/outdated-note';
import { Page } from '@/ui/components/page';
import { ContentSidebar } from '@/ui/components/tiptap-editor/content-sidebar';

export const metadata: Metadata = { title: 'תגובת דעה' };

export default async function OpinionPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const [article, response, viewer] = await Promise.all([
    findArticleBySlug(slug),
    findResponseById(id),
    getCurrentUser(),
  ]);
  if (!article || response?.articleId !== article.id) notFound();
  if (!(await canViewOpinionResponse(response, viewer?.id ?? null))) notFound();

  const sources = await findSourcesByIds(citedSourceIds(response.content));
  const snapshot = snapshotOfContent(
    response.content,
    new Map(sources.map((source) => [source.id, source])),
  );
  const isAuthor = viewer?.id === response.userId;
  const articlePath = `/articles/${slug}`;

  return (
    <Page
      width="wide"
      title={
        <>
          דעה על{' '}
          <Link href={articlePath} className="hover:underline">
            {article.title}
          </Link>
        </>
      }
      subtitle={`${response.user.name} · ${response.cluster.title} · ${formatHebrewDate(response.createdAt)}`}
      actions={
        isAuthor && (
          <OpinionViewActions
            responseId={id}
            isPublished={response.published}
            clusterVisibility={response.cluster.visibility as ClusterVisibility}
            hasAgreements={response._count.agreements > 0}
            canWrite={viewer.status === 'VerifiedUser'}
            editPath={`${articlePath}/opinion/${id}/edit`}
            articlePath={articlePath}
          />
        )
      }
    >
      <DocumentLayout sidebar={<ContentSidebar snapshot={snapshot} content={response.content} />}>
        {!response.published && (
          <p className="alert alert-warning mb-4">
            תגובת הדעה הזאת היא טיוטה, ורק הכותב רואה אותה. היא תוצג לקהילה אחרי לחיצה על
            &quot;פרסום&quot;.
          </p>
        )}
        <div className="card p-6 sm:p-8">
          <ContentRenderer content={response.content} isOwner={isAuthor} imageStatuses={{}} />
        </div>
        <OpinionAgreements response={response} viewer={viewer} />
        {article.currentRevisionId && response.savedAtRevisionId !== article.currentRevisionId && (
          <OutdatedNote revisionId={response.savedAtRevisionId} />
        )}
      </DocumentLayout>
    </Page>
  );
}
