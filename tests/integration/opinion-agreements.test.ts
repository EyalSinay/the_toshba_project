import { beforeEach, describe, expect, it } from 'vitest';
import { agreeWithResponse } from '@/application/opinion/agree-with-response';
import { createOpinionResponse } from '@/application/opinion/create-response';
import { deleteOpinionResponse } from '@/application/opinion/delete-response';
import { updateOpinionResponse } from '@/application/opinion/update-response';
import { withdrawAgreement } from '@/application/opinion/withdraw-agreement';
import { findResponseById } from '@/db/opinion-repository';
import { db } from '@/db/prisma';
import type { ContentNode } from '@/domain/content/document';
import { textVersion } from '@/domain/revision/text-version';
import type { DomainUser } from '@/domain/types';
import { createPublished, createUser, paragraph, race } from './fixtures';

let author: DomainUser;
let reader: DomainUser;
let responseId: string;
let clusterId: string;

const agree = (user: DomainUser, version?: string) =>
  agreeWithResponse({ user, userName: 'יוסי', responseId, version });
const update = (changes: { content?: ContentNode; clusterId?: string; published?: boolean }) =>
  updateOpinionResponse({ user: author, responseId, ...changes });
const load = async () => (await findResponseById(responseId))!;
const count = async () => (await load())._count.agreements;
const notifications = () => db().notification.count({ where: { userId: author.id } });

/** A published opinion in a public cluster. */
beforeEach(async () => {
  author = await createUser();
  reader = await createUser();
  const { articleId } = await createPublished(await createUser());
  ({ responseId, clusterId } = await createOpinionResponse({ user: author, articleId }));
  await db().opinionCluster.update({ where: { id: clusterId }, data: { visibility: 'Public' } });
  await update({ content: paragraph('דעה'), published: true });
});

describe('agreeing with an opinion', () => {
  it('counts each user once and notifies the author', async () => {
    const twice = await race(
      () => agree(reader),
      () => agree(reader),
    );
    expect(twice).toEqual({ succeeded: 1, kinds: ['CONFLICT'] });
    await agree(await createUser());
    expect(await count()).toBe(2);
    expect(await notifications()).toBe(2);
  });

  it('is refused to the author and to unverified users', async () => {
    await expect(agree(author)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    const unverified = await createUser('User', 'PendingVerification');
    await expect(agree(unverified)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    expect(await count()).toBe(0);
  });

  it('is possible only for those who may see the opinion', async () => {
    await db().opinionCluster.update({ where: { id: clusterId }, data: { visibility: 'Shared' } });
    await expect(agree(reader)).rejects.toMatchObject({ kind: 'NOT_FOUND' });
    await db().opinionClusterAccess.create({ data: { clusterId, userId: reader.id } });
    await agree(reader);

    await update({ published: false });
    await expect(agree(await createUser())).rejects.toMatchObject({ kind: 'NOT_FOUND' });
  });

  it('is refused when the text has changed since it was read', async () => {
    const seen = textVersion(await load());
    await update({ content: paragraph('דעה אחרת') });
    await expect(agree(reader, seen)).rejects.toMatchObject({ kind: 'CONFLICT' });
    await agree(reader, textVersion(await load()));
    expect(await count()).toBe(1);
  });
});

describe('an agreement with an opinion', () => {
  beforeEach(() => agree(reader));

  it('can be withdrawn once, and given again', async () => {
    await withdrawAgreement({ user: { ...reader, status: 'PendingVerification' }, responseId });
    expect(await count()).toBe(0);
    expect(await notifications()).toBe(1);
    await expect(withdrawAgreement({ user: reader, responseId })).rejects.toMatchObject({
      kind: 'CONFLICT',
    });
    await agree(reader);
    expect(await count()).toBe(1);
  });

  it('stays when the text does not change', async () => {
    const other = await db().opinionCluster.create({
      data: { title: 'אחר', ownerUserId: author.id, visibility: 'Public' },
    });
    await update({ published: false });
    await update({ content: paragraph('דעה') });
    await update({ clusterId: other.id });
    await update({ published: true });
    expect(await count()).toBe(1);
  });

  it('goes when the text changes, and when the opinion is deleted', async () => {
    await update({ content: paragraph('דעה אחרת'), published: false });
    expect(await count()).toBe(0);

    await update({ published: true });
    await agree(reader);
    await deleteOpinionResponse({ user: author, responseId });
    expect(await db().opinionAgreement.count({ where: { responseId } })).toBe(0);
  });

  it('is never left on a text that was changed at the same moment', async () => {
    const seen = textVersion(await load());
    const other = await createUser();
    await race(
      () => agree(other, seen),
      () => update({ content: paragraph('דעה אחרת') }),
    );
    expect(await count()).toBe(0);
  });
});
