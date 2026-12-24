import { canApproveRevision } from '@/domain/revision/approval';
import { assertTextUnchanged } from '@/domain/revision/text-version';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { lockRevisionAndArticle } from '@/db/locks';
import { withTransaction } from '@/db/prisma';
import { assertRevisionVisible, loadRevision, toDomainRevision } from './_load-revision';
import { performApproval } from './_perform-approval';

export interface ApproveRevisionInput {
  user: DomainUser;
  revisionId: string;
  /** The version of the text the user saw. */
  version?: string;
}

export async function approveRevision({
  user,
  revisionId,
  version,
}: ApproveRevisionInput): Promise<void> {
  await withTransaction(async () => {
    await lockRevisionAndArticle(revisionId);
    const revision = await loadRevision(revisionId);
    assertRevisionVisible(revision, user.id);
    assertAllowed(canApproveRevision(user, toDomainRevision(revision)));
    assertTextUnchanged(version, revision);

    await performApproval({
      revision,
      actingUserId: user.id,
      trigger: 'manual',
      isMinorChange: false,
    });
  });
}
