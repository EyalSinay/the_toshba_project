import { canApproveRevision } from '@/domain/revision/approval';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { lockRevisionForApproval } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { assertRevisionVisible, loadRevision, toDomainRevision } from './_load-revision';
import { performApproval } from './_perform-approval';

export interface ApproveRevisionInput {
  user: DomainUser;
  revisionId: string;
}

export async function approveRevision({ user, revisionId }: ApproveRevisionInput): Promise<void> {
  await withTransaction(async () => {
    await lockRevisionForApproval(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    assertAllowed(canApproveRevision(user, toDomainRevision(revision)));

    await performApproval({
      revision,
      actingUserId: user.id,
      trigger: 'manual',
      isMinorChange: false,
    });
  });
}
