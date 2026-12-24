import { forbidden } from '@/domain/errors';
import { validateTransition } from '@/domain/revision/state-machine';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { deleteAgreementsByRevision } from '@/db/agreement-repository';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockRevisionAndArticle } from '@/db/locks';
import {
  deleteMinorChangeRequest,
  findPendingRequestByRevision,
} from '@/db/minor-change-repository';
import { withTransaction } from '@/db/prisma';
import { updateRevisionStatus } from '@/db/revision-repository';
import { assertRevisionVisible, loadRevision } from './_load-revision';

export interface RetractRevisionInput {
  user: DomainUser;
  revisionId: string;
}

export async function retractRevision({ user, revisionId }: RetractRevisionInput): Promise<void> {
  await withTransaction(async () => {
    await lockRevisionAndArticle(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    if (revision.createdByUserId !== user.id) {
      throw forbidden('רק יוצר הגרסה יכול להחזיר אותה לטיוטה');
    }
    assertAllowed(validateTransition(revision.status, 'Draft'));

    const agreementsDeleted = await deleteAgreementsByRevision(revisionId);
    const pendingRequest = await findPendingRequestByRevision(revisionId);
    if (pendingRequest) await deleteMinorChangeRequest(pendingRequest.id);
    await updateRevisionStatus(revisionId, 'Draft');

    await createAuditLog({
      action: 'REVISION_RETRACTED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      userId: user.id,
      metadata: { agreementsDeleted, mcrDeleted: !!pendingRequest },
    });
  });
}
