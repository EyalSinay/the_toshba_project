import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listPrintableArticles } from '@/db/article-repository';
import { findPrintListById } from '@/db/print-list-repository';
import { orderArticles, readPrintListSettings } from '@/domain/print-list/settings';
import { requirePageViewer } from '@/lib/page-guards';
import { Page } from '@/ui/components/page';
import { PrintListForm } from '@/ui/components/print-list-form';

export const metadata: Metadata = { title: 'רשימת הדפסה' };

export default async function EditPrintListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requirePageViewer(`/print-lists/${id}`);
  const list = await findPrintListById(id);
  if (list?.userId !== viewer.id) notFound();

  const settings = readPrintListSettings(list.settings);
  const { articleIds = [] } = settings;
  const articles = orderArticles(await listPrintableArticles(articleIds), { articleIds });

  return (
    <Page
      title="רשימת הדפסה"
      width="narrow"
      actions={
        <Link href="/print-lists" className="link text-sm">
          לכל הרשימות
        </Link>
      }
    >
      <PrintListForm
        printListId={id}
        initialSettings={settings}
        initialArticles={articles.map(({ id: articleId, title }) => ({
          id: articleId,
          text: title,
        }))}
      />
    </Page>
  );
}
