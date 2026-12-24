import { notFound } from '@/domain/errors';
import { findArticleBySlug } from '@/db/article-repository';
import { listPendingRevisionsByArticle } from '@/db/revision-repository';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';

export const GET = route<{ slug: string }>(async ({ params }) => {
  const article = await findArticleBySlug(params.slug);
  if (!article) throw notFound('המאמר לא נמצא');
  const pendingRevisions = await listPendingRevisionsByArticle(article.id);
  return apiSuccess({ article, pendingRevisions });
});
