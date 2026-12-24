import { forbidden, invalid } from '@/domain/errors';
import { canContribute } from '@/domain/permissions/rules';
import { validateTransition } from '@/domain/revision/state-machine';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockRevisionAndArticle } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { updateRevisionStatus } from '@/db/revision-repository';
import { assertRevisionVisible, loadRevision } from './_load-revision';

export interface SubmitRevisionInput {
  user: DomainUser;
  revisionId: string;
}

export async function submitRevision({ user, revisionId }: SubmitRevisionInput): Promise<void> {
  assertAllowed(canContribute(user.status));

  await withTransaction(async () => {
    await lockRevisionAndArticle(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    if (revision.createdByUserId !== user.id) {
      throw forbidden('רק יוצר הגרסה יכול להגיש אותה');
    }
    if (!revision.title.trim()) throw invalid('יש להזין כותרת לפני ההגשה');
    assertAllowed(validateTransition(revision.status, 'Pending'));

    await updateRevisionStatus(revisionId, 'Pending');
    await createAuditLog({
      action: 'REVISION_SUBMITTED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      userId: user.id,
    });
  });
}
