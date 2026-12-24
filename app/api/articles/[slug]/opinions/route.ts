import { notFound } from '@/domain/errors';
import { findArticleBySlug } from '@/db/article-repository';
import { listResponsesByArticle } from '@/db/opinion-repository';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { getCurrentUser } from '@/lib/auth-utils';
import { parsePaginationParams, toPaginated } from '@/lib/pagination';

export const GET = route<{ slug: string }>(async ({ request, params }) => {
  const { cursor, limit } = parsePaginationParams(request.nextUrl);
  const [article, viewer] = await Promise.all([findArticleBySlug(params.slug), getCurrentUser()]);
  if (!article) throw notFound('המאמר לא נמצא');
  const responses = await listResponsesByArticle(article.id, viewer?.id ?? null, { cursor, limit });
  return apiSuccess(toPaginated(responses, limit));
});
