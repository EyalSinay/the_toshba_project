import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { findArticleBySlug } from '@/db/article-repository';
import {
  findActiveRevisionByArticleAndUser,
  findRevisionById,
  listPendingRevisionsByArticle,
} from '@/db/revision-repository';
import { getCurrentUser } from '@/lib/auth-utils';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { getImageStatusMap } from '@/lib/image-status-map';
import { revisionPath } from '@/lib/revision-paths';
import { ContentRenderer } from '@/ui/components/content-renderer';
import { DocumentLayout, SnapshotTags } from '@/ui/components/document-layout';
import { OpinionList } from '@/ui/components/opinion-list';
import { EmptyState, Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';
import { ContentSidebar } from '@/ui/components/tiptap-editor/content-sidebar';
import { ProposeRevisionButton } from './propose-revision-button';

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

const loadArticle = cache(findArticleBySlug);

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const article = await loadArticle((await params).slug);
  return { title: article?.title };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const [article, viewer] = await Promise.all([loadArticle(slug), getCurrentUser()]);
  if (!article) notFound();

  const [currentRevision, pendingRevisions, ownActiveRevision] = await Promise.all([
    article.currentRevisionId ? findRevisionById(article.currentRevisionId) : null,
    listPendingRevisionsByArticle(article.id),
    viewer ? findActiveRevisionByArticleAndUser(article.id, viewer.id) : null,
  ]);
  const imageStatuses = await getImageStatusMap(currentRevision?.content ?? {});
  const isVerified = viewer?.status === 'VerifiedUser';

  return (
    <Page
      width="wide"
      title={<span className="font-serif text-4xl">{article.title}</span>}
      subtitle={<SnapshotTags snapshot={article.snapshot} />}
      actions={
        <>
          <Link href={`/articles/${slug}/revisions`} className="link text-sm">
            היסטוריית גרסאות
          </Link>
          {isVerified && (
            <ProposeRevisionButton
              articleId={article.id}
              slug={slug}
              existingActiveRevisionId={ownActiveRevision?.id ?? null}
            />
          )}
        </>
      }
    >
      <DocumentLayout
        sidebar={
          currentRevision &&
          article.snapshot && (
            <ContentSidebar snapshot={article.snapshot} content={currentRevision.content} />
          )
        }
        aside={
          <OpinionList
            slug={slug}
            articleId={article.id}
            currentRevisionId={article.currentRevisionId}
            viewerId={viewer?.id ?? null}
            canWrite={isVerified}
          />
        }
      >
        {currentRevision ? (
          <article className="card p-6 sm:p-8">
            <ContentRenderer
              content={currentRevision.content}
              isOwner={viewer?.id === currentRevision.createdByUserId}
              imageStatuses={imageStatuses}
            />
          </article>
        ) : (
          <EmptyState>אין תוכן עדיין.</EmptyState>
        )}
      </DocumentLayout>

      {pendingRevisions.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-semibold">הצעות עדכון ממתינות</h2>
          <ul className="card divide-y divide-gray-200">
            {pendingRevisions.map((revision) => (
              <li key={revision.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <Link href={revisionPath(revision)} className="link font-medium">
                    {revision.title}
                  </Link>
                  <p className="text-sm text-gray-600">
                    {revision.createdBy.name} · {formatHebrewDate(revision.createdAt)}
                  </p>
                </div>
                <StatusBadge type="requestStatus" value={revision.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
