import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { findArticleBySlug } from '@/db/article-repository';
import { findResponseById } from '@/db/opinion-repository';
import { findSourcesByIds } from '@/db/source-repository';
import { citedSourceIds } from '@/domain/content/snapshot';
import { requirePageViewer } from '@/lib/page-guards';
import { OpinionEditor } from '@/ui/components/opinion-editor';
import { Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'עריכת דעה' };

export default async function EditOpinionPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const articlePath = `/articles/${slug}`;
  const viewPath = `${articlePath}/opinion/${id}`;
  const viewer = await requirePageViewer(`${viewPath}/edit`);
  const [article, response] = await Promise.all([findArticleBySlug(slug), findResponseById(id)]);
  if (!article || response?.articleId !== article.id || response.userId !== viewer.id) notFound();
  // An unverified author may only hide or delete the opinion, on its own page.
  if (viewer.status !== 'VerifiedUser') redirect(viewPath);
  const sources = await findSourcesByIds(citedSourceIds(response.content));

  return (
    <Page
      width="wide"
      title={`דעה על ${article.title}`}
      subtitle="הדעה מוסתרת מהקהילה בזמן העריכה, ומתפרסמת מחדש מדף הצפייה."
      actions={
        <Link href={viewPath} className="btn btn-secondary">
          סיום העריכה
        </Link>
      }
    >
      <OpinionEditor
        responseId={id}
        initialContent={response.content}
        initialSources={sources}
        initialClusterId={response.clusterId}
        isPublished={response.published}
        articlePath={articlePath}
      />
    </Page>
  );
}
