import { AppError, invalid, notFound } from '@/domain/errors';
import { canContribute } from '@/domain/permissions/rules';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { findArticleById } from '@/db/article-repository';
import { lockArticle, lockUser } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import {
  createRevisionWithSnapshot,
  findActiveRevisionByArticleAndUser,
  findRevisionById,
} from '@/db/revision-repository';

export interface CreateRevisionInput {
  user: DomainUser;
  title?: string;
  articleId?: string;
}

export interface CreateRevisionResult {
  revisionId: string;
}

export async function createRevision(input: CreateRevisionInput): Promise<CreateRevisionResult> {
  const { user, articleId } = input;
  assertAllowed(canContribute(user.status));

  if (!articleId) {
    if (!input.title) throw invalid('יש להזין כותרת');
    const revision = await createRevisionWithSnapshot({
      title: input.title,
      createdByUserId: user.id,
    });
    return { revisionId: revision.id };
  }

  return withTransaction(async () => {
    // Waits for an approval in progress, which would otherwise miss this draft
    // and leave it open on top of the text it has just replaced.
    await lockArticle(articleId);
    // Two parallel requests must not both pass the one-active-revision check.
    await lockUser(user.id);
    const existing = await findActiveRevisionByArticleAndUser(articleId, user.id);
    if (existing) {
      throw new AppError('CONFLICT', 'כבר יש לך הצעה פעילה למאמר הזה', {
        code: 'ACTIVE_REVISION_ALREADY_EXISTS',
        details: { existingRevisionId: existing.id },
      });
    }

    const article = await findArticleById(articleId);
    if (!article) throw notFound('המאמר לא נמצא');
    const current = article.currentRevisionId
      ? await findRevisionById(article.currentRevisionId)
      : null;

    const revision = await createRevisionWithSnapshot({
      title: current?.title ?? article.title,
      content: current?.content,
      createdByUserId: user.id,
      articleId,
      snapshot: current?.snapshot,
    });
    return { revisionId: revision.id };
  });
}
