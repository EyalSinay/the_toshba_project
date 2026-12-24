import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createOpinionResponse } from '@/application/opinion/create-response';
import { canViewOpinionResponse } from '@/application/opinion/can-view-response';
import { updateOpinionResponse } from '@/application/opinion/update-response';
import { createRevision } from '@/application/revision/create-revision';
import { updateRevision } from '@/application/revision/update-revision';
import { mergeTopics } from '@/application/topic/merge-topics';
import { changeUserRole } from '@/application/user/change-user-role';
import { registerUser } from '@/application/user/register-user';
import { signInWithGoogle, verifyCredentials } from '@/application/user/sign-in';
import { adminVerifyUser } from '@/application/verification/admin-verify-user';
import { approveVerification } from '@/application/verification/approve-verification';
import { requestVerification } from '@/application/verification/request-verification';
import { revokeVerification } from '@/application/verification/revoke-verification';
import { listArticlesForTable } from '@/db/article-repository';
import { db, withTransaction } from '@/db/prisma';
import { findResponseById } from '@/db/opinion-repository';
import { createPublished, createUser, paragraph, race } from './fixtures';

describe('accounts', () => {
  const password = 'long enough password';

  it('are found by address in any letter case, with the right password only', async () => {
    const email = `Dana.${randomUUID()}@Example.com`;
    await registerUser({ email, password, name: 'דנה' });

    expect(await verifyCredentials(email.toLowerCase(), password)).toMatchObject({ name: 'דנה' });
    expect(await verifyCredentials(email, `${password}!`)).toBeNull();
    expect(await verifyCredentials('nobody@example.com', password)).toBeNull();
    await expect(
      registerUser({ email: email.toUpperCase(), password, name: 'דנה' }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' });
  });

  it('drop a password that was set before Google confirmed who owns the address', async () => {
    const email = `${randomUUID()}@example.com`;
    await registerUser({ email, password, name: 'מתחזה' });

    const profile = { googleId: randomUUID(), email, name: 'דנה' };
    expect(await signInWithGoogle({ ...profile, emailVerified: false })).toBe(false);
    expect(await verifyCredentials(email, password)).not.toBeNull();

    expect(await signInWithGoogle({ ...profile, emailVerified: true })).toBe(true);
    expect(await verifyCredentials(email, password)).toBeNull();
  });
});

describe('verification', () => {
  it('makes the user verified, can be revoked and granted again', async () => {
    const user = await createUser('User', 'PendingVerification');
    const verifier = await createUser();
    const admin = await createUser('Admin');
    const status = async () =>
      (await db().user.findUniqueOrThrow({ where: { id: user.id } })).status;

    const { requestId } = await requestVerification({
      requestingUser: user,
      requestedVerifierId: verifier.id,
      message: 'שלום',
    });
    await expect(
      approveVerification({ requestId, actingUser: await createUser() }),
    ).rejects.toThrow();
    await approveVerification({ requestId, actingUser: verifier });
    expect(await status()).toBe('VerifiedUser');

    await revokeVerification({ actingUser: admin, targetUserId: user.id });
    expect(await status()).toBe('PendingVerification');
    await adminVerifyUser({ actingUser: admin, targetUserId: user.id });
    expect(await status()).toBe('VerifiedUser');
  });

  it('allows one open request at a time', async () => {
    const requestingUser = await createUser('User', 'PendingVerification');
    const { id: requestedVerifierId } = await createUser();
    const request = () =>
      requestVerification({ requestingUser, requestedVerifierId, message: 'שלום' });
    expect(await race(request, request)).toEqual({ succeeded: 1, kinds: ['CONFLICT'] });
  });

  it('keeps unverified users from writing', async () => {
    const user = await createUser('User', 'PendingVerification');
    await expect(createRevision({ user, title: 'שבת' })).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    });
  });
});

describe('roles', () => {
  it('are changed by an admin, but not their own', async () => {
    const admin = await createUser('Admin');
    const user = await createUser();
    await changeUserRole({ actingUser: admin, targetUserId: user.id, newRole: 'Moderator' });
    expect((await db().user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe('Moderator');
    await expect(
      changeUserRole({ actingUser: admin, targetUserId: admin.id, newRole: 'User' }),
    ).rejects.toThrow();
    await expect(
      changeUserRole({
        actingUser: await createUser('Senior'),
        targetUserId: user.id,
        newRole: 'Admin',
      }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' });
  });
});

describe('opinions', () => {
  it('stay hidden until published, and then follow the cluster', async () => {
    const author = await createUser();
    const reader = await createUser();
    const { articleId } = await createPublished(await createUser());
    const { responseId, clusterId } = await createOpinionResponse({ user: author, articleId });
    const isVisible = async (viewerId: string | null) =>
      canViewOpinionResponse((await findResponseById(responseId))!, viewerId);

    await db().opinionCluster.update({ where: { id: clusterId }, data: { visibility: 'Public' } });
    expect(await isVisible(author.id)).toBe(true);
    expect(await isVisible(reader.id)).toBe(false);

    await updateOpinionResponse({ user: author, responseId, published: true });
    expect(await isVisible(null)).toBe(true);

    await db().opinionCluster.update({ where: { id: clusterId }, data: { visibility: 'Shared' } });
    expect(await isVisible(reader.id)).toBe(false);
    await db().opinionClusterAccess.create({ data: { clusterId, userId: reader.id } });
    expect(await isVisible(reader.id)).toBe(true);
    expect(await isVisible(null)).toBe(false);
  });

  it('open one default cluster for two first responses', async () => {
    const user = await createUser();
    const { articleId } = await createPublished(await createUser());
    const create = () => createOpinionResponse({ user, articleId });
    expect((await race(create, create)).succeeded).toBe(2);
    expect(await db().opinionCluster.count({ where: { ownerUserId: user.id } })).toBe(1);
  });
});

describe('the articles table', () => {
  it('finds text with quotation marks in the content, and nothing for no source', async () => {
    const { revisionId, articleId } = await createPublished(await createUser());
    const word = `רש"י ${randomUUID()}`;
    await db().articleRevision.update({
      where: { id: revisionId },
      data: { content: paragraph(`כתב ${word} כאן`) },
    });

    const { items } = await listArticlesForTable({ search: word, searchInContent: true });
    expect(items.map(({ id }) => id)).toEqual([articleId]);
    expect(await listArticlesForTable({ sourceRefs: [] })).toEqual({ items: [], total: 0 });
  });
});

describe('merging topics', () => {
  const mark = ({ id, text }: { id: string; text: string }) => ({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'topicMark', attrs: { topicId: id, topicText: text } }],
      },
    ],
  });

  it('moves every mention to the winner', async () => {
    const [victim, winner] = [
      await db().topic.create({ data: { text: `שבת ${randomUUID()}` } }),
      await db().topic.create({ data: { text: `שבתות ${randomUUID()}` } }),
    ];
    const user = await createUser();
    const { revisionId } = await createRevision({ user, title: 'שבת' });
    await updateRevision({
      user,
      revisionId,
      title: 'שבת',
      content: mark(victim),
      snapshot: { topicsSnapshot: [victim] },
    });

    await mergeTopics({
      actingUser: await createUser('Moderator'),
      victimId: victim.id,
      winnerId: winner.id,
    });

    const revision = await db().articleRevision.findUniqueOrThrow({
      where: { id: revisionId },
      include: { snapshot: true },
    });
    expect(revision.content).toEqual(mark(winner));
    expect(revision.snapshot.topicsSnapshot).toEqual([winner]);
    expect(await db().topic.findUnique({ where: { id: victim.id } })).toBeNull();
  });

  it("doesn't undo a save that happens meanwhile", async () => {
    const createTopic = () => db().topic.create({ data: { text: randomUUID() } });
    const [victim, winner] = [await createTopic(), await createTopic()];
    const user = await createUser();
    const admin = await createUser('Admin');
    const { revisionId } = await createRevision({ user, title: 'שבת' });
    const save = (content: unknown) =>
      updateRevision({ user, revisionId, title: 'שבת', content, snapshot: {} });
    await save(mark(victim));

    // The two may also collide, and then one of them has to be sent again.
    const saving = save(paragraph('חדש')).catch(() => save(paragraph('חדש')));
    const merging = mergeTopics({
      actingUser: admin,
      victimId: victim.id,
      winnerId: winner.id,
    }).catch(() => {});
    await Promise.all([saving, merging]);

    const revision = await db().articleRevision.findUniqueOrThrow({ where: { id: revisionId } });
    expect(revision.content).toEqual(paragraph('חדש'));
  });
});

describe('withTransaction', () => {
  it('undoes everything when a nested step fails', async () => {
    const text = randomUUID();
    await expect(
      withTransaction(async () => {
        await withTransaction(() => db().topic.create({ data: { text } }));
        throw new Error('failed later');
      }),
    ).rejects.toThrow('failed later');
    expect(await db().topic.findUnique({ where: { text } })).toBeNull();
  });
});
