import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { listPrintableArticles } from '@/db/article-repository';
import { listResponsesByArticle } from '@/db/opinion-repository';
import { findPrintListById } from '@/db/print-list-repository';
import { orderArticles, readPrintListSettings } from '@/domain/print-list/settings';
import { getImageStatusMap } from '@/lib/image-status-map';
import { requirePageViewer } from '@/lib/page-guards';
import { ContentRenderer } from '@/ui/components/content-renderer';
import { EmptyState, Page } from '@/ui/components/page';
import { PrintButton } from './print-button';

export const metadata: Metadata = { title: 'הדפסה' };

const MAX_OPINIONS_PER_ARTICLE = 100;

export default async function PrintListPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requirePageViewer(`/print-lists/${id}/print`);
  const list = await findPrintListById(id);
  if (list?.userId !== viewer.id) notFound();

  const settings = readPrintListSettings(list.settings);
  const articles = orderArticles(await listPrintableArticles(settings.articleIds ?? []), settings);
  if (articles.length === 0) {
    return (
      <Page title="הדפסה" width="narrow">
        <EmptyState>לא נבחרו מאמרים להדפסה.</EmptyState>
      </Page>
    );
  }

  const sections = await Promise.all(
    articles.map(async ({ id: articleId, title, currentRevision }) => ({
      id: articleId,
      title,
      content: currentRevision?.content ?? {},
      imageStatuses: await getImageStatusMap(currentRevision?.content ?? {}),
      opinions: settings.includeClusters
        ? await listResponsesByArticle(articleId, viewer.id, { limit: MAX_OPINIONS_PER_ARTICLE })
        : [],
    })),
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <PrintButton />
      {sections.map(({ id: articleId, title, content, imageStatuses, opinions }) => (
        <article
          key={articleId}
          className="mb-12 break-after-page border-b border-gray-300 pb-12 last:mb-0 last:break-after-auto last:border-0 print:border-0"
        >
          <h1 className="mb-5 font-serif text-3xl font-bold">{title}</h1>
          <ContentRenderer content={content} isOwner={false} imageStatuses={imageStatuses} />
          {opinions.length > 0 && (
            <section className="mt-8 space-y-6 border-t border-gray-300 pt-5">
              <h2 className="text-xl font-semibold">תגובות דעה</h2>
              {opinions.map((opinion) => (
                <div key={opinion.id}>
                  <h3 className="text-sm text-gray-600">
                    {opinion.user.name} · {opinion.cluster.title}
                  </h3>
                  <ContentRenderer content={opinion.content} isOwner={false} imageStatuses={{}} />
                </div>
              ))}
            </section>
          )}
        </article>
      ))}
    </main>
  );
}
