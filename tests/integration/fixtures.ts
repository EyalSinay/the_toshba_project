import { randomUUID } from 'node:crypto';
import { createRevision } from '@/application/revision/create-revision';
import { submitRevision } from '@/application/revision/submit-revision';
import { updateRevision } from '@/application/revision/update-revision';
import { approveRevision } from '@/application/revision/approve-revision';
import { db } from '@/db/prisma';
import { AppError } from '@/domain/errors';
import type { DomainUser, UserRole, UserStatus } from '@/domain/types';

export async function createUser(
  role: UserRole = 'User',
  status: UserStatus = 'VerifiedUser',
): Promise<DomainUser> {
  const user = await db().user.create({
    data: { email: `${randomUUID()}@example.com`, name: 'בודק', role, status },
  });
  return { id: user.id, role: user.role, status: user.status };
}

export const paragraph = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

/** A revision of its own, or one that proposes a change to an article. */
export async function createPending(user: DomainUser, articleId?: string): Promise<string> {
  const { revisionId } = await createRevision({ user, articleId, title: 'שבת' });
  await updateRevision({
    user,
    revisionId,
    title: 'שבת',
    content: paragraph(`נוסח ${revisionId}`),
    snapshot: {},
  });
  await submitRevision({ user, revisionId });
  return revisionId;
}

export async function createPublished(author: DomainUser) {
  const revisionId = await createPending(author);
  await approveRevision({ user: await createUser('Admin'), revisionId });
  const { articleId } = await db().articleRevision.findUniqueOrThrow({ where: { id: revisionId } });
  return { revisionId, articleId: articleId! };
}

export async function statusOf(revisionId: string) {
  return (await db().articleRevision.findUniqueOrThrow({ where: { id: revisionId } })).status;
}

/** Runs conflicting actions at once and reports how each of them ended. */
export async function race(...actions: Array<() => Promise<unknown>>) {
  const results = await Promise.allSettled(actions.map((action) => action()));
  const failures = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason as unknown] : [],
  );
  return {
    succeeded: results.length - failures.length,
    // Anything but an AppError would reach the user as a server error.
    kinds: failures.map((error) => (error instanceof AppError ? error.kind : String(error))),
  };
}
