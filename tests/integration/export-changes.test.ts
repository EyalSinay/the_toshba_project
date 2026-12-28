import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createAgreement } from '@/application/agreement/create-agreement';
import { agreeWithResponse } from '@/application/opinion/agree-with-response';
import { createOpinionResponse } from '@/application/opinion/create-response';
import { deleteOpinionResponse } from '@/application/opinion/delete-response';
import { updateOpinionCluster } from '@/application/opinion/update-cluster';
import { updateOpinionResponse } from '@/application/opinion/update-response';
import { withdrawAgreement } from '@/application/opinion/withdraw-agreement';
import { createPrintList } from '@/application/print-list/create-print-list';
import { deletePrintList } from '@/application/print-list/delete-print-list';
import { approveRevision } from '@/application/revision/approve-revision';
import { createRevision } from '@/application/revision/create-revision';
import { deleteDraft } from '@/application/revision/delete-draft';
import { updateRevision } from '@/application/revision/update-revision';
import { mergeTopics } from '@/application/topic/merge-topics';
import { createImage, deleteImage } from '@/db/image-repository';
import { db, withTransaction } from '@/db/prisma';
import { createManySources } from '@/db/source-repository';
import type { DomainUser } from '@/domain/types';
import { createPending, createPublished, createUser, paragraph } from './fixtures';

const LONG_AGO = new Date('2020-01-01T00:00:00Z');

/** Runs an action and returns the items it marked, as "type:id", sorted. */
async function marks(action: () => Promise<unknown>): Promise<string[]> {
  await db().exportChange.updateMany({ data: { changedAt: LONG_AGO } });
  await action();
  const rows = await db().exportChange.findMany({ where: { changedAt: { gt: LONG_AGO } } });
  return rows.map(({ entityType, entityId }) => `${entityType}:${entityId}`).sort();
}

let author: DomainUser;

beforeEach(async () => {
  author = await createUser();
});

describe('the export change log', () => {
  it('records the time of the change, by the clock of the server', async () => {
    const before = Date.now();
    const { revisionId } = await createRevision({ user: author, title: 'שבת' });
    const { changedAt } = await db().exportChange.findUniqueOrThrow({
      where: { entityType_entityId: { entityType: 'Revision', entityId: revisionId } },
    });
    // The database may run on another computer.
    expect(Math.abs(changedAt.getTime() - before)).toBeLessThan(60_000);
  });

  it('records nothing for an action that failed', async () => {
    const marked = await marks(() =>
      withTransaction(async () => {
        await db().topic.create({ data: { text: randomUUID() } });
        throw new Error('failed later');
      }).catch(() => {}),
    );
    expect(marked).toEqual([]);
  });

  it('gives everything in one transaction the same time', async () => {
    await marks(() => createPublished(author));
    const { articleId } = await createPublished(author);
    const revision = await createPending(await createUser(), articleId);
    await marks(async () =>
      approveRevision({ user: await createUser('Admin'), revisionId: revision }),
    );
    const rows = await db().exportChange.findMany({
      where: { entityId: { in: [articleId, revision] } },
    });
    expect(rows).toHaveLength(2);
    expect(rows[0].changedAt).toEqual(rows[1].changedAt);
  });
});

describe('a revision is marked', () => {
  it('when it is saved, alone while it is not the current one', async () => {
    const { articleId } = await createPublished(await createUser());
    const { revisionId } = await createRevision({ user: author, articleId });
    const save = () =>
      updateRevision({
        user: author,
        revisionId,
        title: 'שבת',
        content: paragraph('א'),
        snapshot: { topicsSnapshot: [] },
      });
    expect(await marks(save)).toEqual([`Revision:${revisionId}`]);
  });

  it('when someone agrees with it', async () => {
    const revisionId = await createPending(author);
    const user = await createUser();
    const agree = () => createAgreement({ user, userName: 'בודק', revisionId });
    expect(await marks(agree)).toEqual([`Revision:${revisionId}`]);
  });

  it('when it is deleted, with everything that belongs to it', async () => {
    const { revisionId } = await createRevision({ user: author, title: 'שבת' });
    await createImage({ revisionId, url: '/uploads/images/x.png', uploadedByUserId: author.id });
    expect(await marks(() => deleteDraft({ user: author, revisionId }))).toEqual([
      `Revision:${revisionId}`,
    ]);
  });

  it('together with its article, for a change in the current one', async () => {
    const { revisionId, articleId } = await createPublished(author);
    const both = [`Article:${articleId}`, `Revision:${revisionId}`];
    const { snapshotId } = await db().articleRevision.findUniqueOrThrow({
      where: { id: revisionId },
    });
    const image = { revisionId, url: '/uploads/images/y.png', uploadedByUserId: author.id };

    let imageId = '';
    expect(await marks(async () => (imageId = (await createImage(image)).id))).toEqual(both);
    expect(await marks(() => deleteImage(imageId))).toEqual(both);
    expect(
      await marks(() =>
        db().articleSnapshot.update({ where: { id: snapshotId }, data: { contentLength: 7 } }),
      ),
    ).toEqual(both);
    expect(
      await marks(() =>
        db().articleRevision.update({ where: { id: revisionId }, data: { title: 'חדש' } }),
      ),
    ).toEqual(both);
  });

  it('when it is approved, with the article and the proposals that lost', async () => {
    const { articleId } = await createPublished(author);
    const winner = await createPending(await createUser(), articleId);
    const loser = await createPending(await createUser(), articleId);
    const admin = await createUser('Admin');
    expect(await marks(() => approveRevision({ user: admin, revisionId: winner }))).toEqual(
      [`Article:${articleId}`, `Revision:${winner}`, `Revision:${loser}`].sort(),
    );
  });
});

describe('an opinion is marked', () => {
  let responseId: string;
  let clusterId: string;
  let reader: DomainUser;

  beforeEach(async () => {
    reader = await createUser();
    const { articleId } = await createPublished(await createUser());
    ({ responseId, clusterId } = await createOpinionResponse({ user: author, articleId }));
    await db().opinionCluster.update({ where: { id: clusterId }, data: { visibility: 'Public' } });
    await updateOpinionResponse({ user: author, responseId, published: true });
  });

  it('when it is hidden, agreed with, or deleted', async () => {
    const only = [`Opinion:${responseId}`];
    const agree = () => agreeWithResponse({ user: reader, userName: 'יוסי', responseId });
    expect(await marks(agree)).toEqual(only);
    expect(await marks(() => withdrawAgreement({ user: reader, responseId }))).toEqual(only);
    const hide = () => updateOpinionResponse({ user: author, responseId, published: false });
    expect(await marks(hide)).toEqual(only);
    expect(await marks(() => deleteOpinionResponse({ user: author, responseId }))).toEqual(only);
  });

  it('with its cluster, when the cluster or its access list changes', async () => {
    const both = [`Cluster:${clusterId}`, `Opinion:${responseId}`];
    const update = (changes: { title?: string; accessUserIds?: string[] }) => () =>
      updateOpinionCluster({ user: author, clusterId, ...changes });
    expect(await marks(update({ title: 'שם חדש' }))).toEqual(both);
    const share = () =>
      db().opinionClusterAccess.create({ data: { clusterId, userId: reader.id } });
    expect(await marks(share)).toEqual(both);
    const unshare = () => db().opinionClusterAccess.deleteMany({ where: { clusterId } });
    expect(await marks(unshare)).toEqual(both);
    expect(await marks(update({ accessUserIds: [reader.id] }))).toEqual(both);
  });

  it('when the deletion of its cluster deletes it', async () => {
    const remove = () => db().opinionCluster.delete({ where: { id: clusterId } });
    expect(await marks(remove)).toEqual([`Cluster:${clusterId}`, `Opinion:${responseId}`]);
  });
});

describe('other items are marked', () => {
  it('when topics are merged, with every text that mentioned the one that is gone', async () => {
    const createTopic = () => db().topic.create({ data: { text: randomUUID() } });
    const [victim, winner] = [await createTopic(), await createTopic()];
    const { revisionId } = await createRevision({ user: author, title: 'שבת' });
    const snapshot = { topicsSnapshot: [victim] };
    await updateRevision({ user: author, revisionId, title: 'שבת', snapshot });

    const merge = async () =>
      mergeTopics({
        actingUser: await createUser('Admin'),
        victimId: victim.id,
        winnerId: winner.id,
      });
    expect(await marks(merge)).toEqual([`Revision:${revisionId}`, `Topic:${victim.id}`]);
  });

  it('when a sage or a print list is added or deleted', async () => {
    let id = '';
    const addSage = async () => {
      id = (await db().sage.create({ data: { text: randomUUID() } })).id;
    };
    expect(await marks(addSage)).toEqual([`Sage:${id}`]);
    const addList = async () => {
      id = (await createPrintList({ user: author, settings: {} })).id;
    };
    expect(await marks(addList)).toEqual([`PrintList:${id}`]);
    expect(await marks(() => deletePrintList({ user: author, printListId: id }))).toEqual([
      `PrintList:${id}`,
    ]);
  });

  it('when sources are loaded, once for each book', async () => {
    const books = [`א ${randomUUID()}`, `ב ${randomUUID()}`];
    const sources = books.flatMap((book, bookIndex) =>
      [0, 1, 2].map((sourceIndex) => ({
        book,
        label: `${book} ${sourceIndex}`,
        path: `${book}.${sourceIndex}`,
        bookIndex,
        sourceIndex,
      })),
    );
    expect(await marks(() => createManySources(sources))).toEqual(
      books.map((book) => `SourceBook:${book}`),
    );
  });
});
