import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findArticleBySlug } from '@/db/article-repository';
import { listRevisionsByArticle } from '@/db/revision-repository';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { EmptyState, Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';

export const metadata: Metadata = { title: 'היסטוריית גרסאות' };

export default async function ArticleRevisionsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await findArticleBySlug(slug);
  if (!article) notFound();

  const revisions = await listRevisionsByArticle(article.id);
  const approved = revisions.filter((revision) => revision.status === 'Approved');

  return (
    <Page
      width="narrow"
      title="היסטוריית גרסאות"
      subtitle={
        <Link href={`/articles/${slug}`} className="link">
          {article.title}
        </Link>
      }
    >
      {approved.length === 0 ? (
        <EmptyState>אין גרסאות מאושרות.</EmptyState>
      ) : (
        <ul className="card divide-y divide-gray-200">
          {approved.map((revision) => (
            <li key={revision.id}>
              <Link
                href={`/articles/${slug}/revisions/${revision.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-gray-50"
              >
                <span>
                  <span className="font-medium">{revision.title}</span>
                  <span className="block text-sm text-gray-600">
                    {revision.createdBy.name} · {formatHebrewDate(revision.createdAt)}
                  </span>
                </span>
                <StatusBadge
                  type="requestStatus"
                  value={revision.id === article.currentRevisionId ? 'Current' : revision.status}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
