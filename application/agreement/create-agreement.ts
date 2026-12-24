import { canAgree } from '@/domain/agreement/rules';
import { conflict } from '@/domain/errors';
import { shouldAutoApprove } from '@/domain/revision/approval';
import { assertAllowed, type DomainUser } from '@/domain/types';
import {
  countAgreementsByRevision,
  createAgreement as insertAgreement,
  hasUserAgreed,
} from '@/db/agreement-repository';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockRevisionForApproval } from '@/db/locks';
import { findApprovedRequestByRevision } from '@/db/minor-change-repository';
import { createNotification } from '@/db/notification-repository';
import { withTransaction } from '@/db/prisma';
import {
  assertRevisionVisible,
  loadRevision,
  toDomainRevision,
} from '@/application/revision/_load-revision';
import { performApproval } from '@/application/revision/_perform-approval';

export interface CreateAgreementInput {
  user: DomainUser;
  userName: string;
  revisionId: string;
}

export interface CreateAgreementResult {
  agreementCount: number;
  approved: boolean;
}

export async function createAgreement(input: CreateAgreementInput): Promise<CreateAgreementResult> {
  const { user, revisionId } = input;

  return withTransaction(async () => {
    // Also serializes the count, so exactly one agreement reaches the threshold.
    await lockRevisionForApproval(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    assertAllowed(canAgree(user, toDomainRevision(revision)));
    if (await hasUserAgreed(revisionId, user.id)) throw conflict('כבר הסכמת לגרסה הזאת');

    await insertAgreement(revisionId, user.id);
    const agreementCount = await countAgreementsByRevision(revisionId);

    await createAuditLog({
      action: 'AGREEMENT_CREATED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      userId: user.id,
    });
    await createNotification({
      userId: revision.createdByUserId,
      type: 'AGREEMENT_RECEIVED',
      entityType: 'ArticleRevision',
      entityId: revisionId,
      message: `${input.userName || 'משתמש'} הסכים לגרסה שלך (${agreementCount} הסכמות)`,
    });

    const approved = shouldAutoApprove(agreementCount);
    if (approved) {
      const approvedMinorChange = await findApprovedRequestByRevision(revisionId);
      await performApproval({
        revision,
        actingUserId: user.id,
        trigger: 'agreement_threshold',
        isMinorChange: approvedMinorChange !== null,
      });
    }
    return { agreementCount, approved };
  });
}
