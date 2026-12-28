import { conflict } from '@/domain/errors';
import { canAgreeWithResponse } from '@/domain/opinion/rules';
import { assertTextUnchanged } from '@/domain/revision/text-version';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { findArticleById } from '@/db/article-repository';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockOpinionResponse } from '@/db/locks';
import { createNotification } from '@/db/notification-repository';
import { createOpinionAgreement, hasAgreedWithResponse } from '@/db/opinion-agreement-repository';
import { withTransaction } from '@/db/prisma';
import { loadVisibleResponse } from './_load';

export interface AgreeWithResponseInput {
  user: DomainUser;
  userName: string;
  responseId: string;
  /** The version of the text the user saw. */
  version?: string;
}

export async function agreeWithResponse({
  user,
  userName,
  responseId,
  version,
}: AgreeWithResponseInput): Promise<void> {
  await withTransaction(async () => {
    await lockOpinionResponse(responseId);
    const response = await loadVisibleResponse(responseId, user.id);
    assertAllowed(canAgreeWithResponse(user, response));
    assertTextUnchanged(version, response);
    if (await hasAgreedWithResponse(responseId, user.id)) throw conflict('כבר הסכמת לדעה הזאת');

    await createOpinionAgreement(responseId, user.id);
    await createAuditLog({
      action: 'OPINION_AGREEMENT_CREATED',
      entityType: 'OpinionResponse',
      entityId: responseId,
      userId: user.id,
    });
    const article = await findArticleById(response.articleId);
    await createNotification({
      userId: response.userId,
      type: 'OPINION_AGREEMENT_RECEIVED',
      entityType: 'OpinionResponse',
      entityId: responseId,
      message: `התקבלה הסכמה של ${userName || 'משתמש'} לדעה שלך על "${article?.title ?? ''}"`,
    });
  });
}
