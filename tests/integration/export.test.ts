import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { exportChanges, removalHash } from '@/application/export/export-changes';
import {
  exportRevisionDocument,
  exportRevisionMarkdown,
} from '@/application/export/export-revision';
import { createOpinionResponse } from '@/application/opinion/create-response';
import { deleteOpinionResponse } from '@/application/opinion/delete-response';
import { updateOpinionCluster } from '@/application/opinion/update-cluster';
import { updateOpinionResponse } from '@/application/opinion/update-response';
import { createPrintList } from '@/application/print-list/create-print-list';
import { createRevision } from '@/application/revision/create-revision';
import { updateRevision } from '@/application/revision/update-revision';
import { createImage } from '@/db/image-repository';
import { db } from '@/db/prisma';
import { createManySources } from '@/db/source-repository';
import { itemKey } from '@/domain/export/item-type';
import type { ClusterVisibility, DomainUser } from '@/domain/types';
import { createPending, createPublished, createUser, paragraph } from './fixtures';

const siteUrl = 'https://example.com';

/** All the pages of a sync, put together. */
async function sync(viewer: DomainUser | null, since: Date | null = null) {
  const items = new Map<string, { path: string; markdown: string }>();
  const removed = new Set<string>();
  let pages = 0;
  let received = 0;
  const first = await exportChanges({
    since,
    until: null,
    after: null,
    viewerId: viewer?.id ?? null,
    siteUrl,
  });
  for (let page = first; ;) {
    pages++;
    received += page.items.length;
    expect(page.until).toEqual(first.until);
    page.items.forEach((item) => items.set(itemKey(item), item));
    page.removed.forEach((hash) => removed.add(hash));
    if (!page.nextCursor) break;
    page = await exportChanges({ ...page.nextCursor, viewerId: viewer?.id ?? null, siteUrl });
  }
  return { items, removed, pages, received, until: first.until, datasetId: first.datasetId };
}

let author: DomainUser;
let friend: DomainUser;
let stranger: DomainUser;
let articleId: string;

beforeAll(async () => {
  [author, friend, stranger] = [await createUser(), await createUser(), await createUser('Admin')];
  ({ articleId } = await createPublished(author));
});

/** An opinion of the author, in a cluster that is shared with the friend. */
async function createOpinion(visibility: ClusterVisibility, published = true) {
  const { responseId } = await createOpinionResponse({ user: author, articleId });
  const cluster = await db().opinionCluster.create({
    data: { title: 'דעות', ownerUserId: author.id, visibility },
  });
  await db().opinionClusterAccess.create({ data: { clusterId: cluster.id, userId: friend.id } });
  await updateOpinionResponse({
    user: author,
    responseId,
    content: paragraph('דעה'),
    clusterId: cluster.id,
    published,
  });
  return { opinion: `opinion:${responseId}`, cluster: `cluster:${cluster.id}`, responseId };
}

/** Who gets the item: the guest, the author, the friend and the stranger, in this order. */
async function whoGets(...keys: string[]) {
  const all = await Promise.all([null, author, friend, stranger].map((viewer) => sync(viewer)));
  return keys.map((key) => all.map(({ items }) => items.has(key)));
}

describe('a full download holds', () => {
  const EVERYONE = [true, true, true, true];
  const AUTHOR = [false, true, false, false];
  const SHARED = [false, true, true, false];

  it('articles and submitted revisions for everyone, and drafts for their author', async () => {
    const { revisionId: draft } = await createRevision({ user: author, title: 'טיוטה' });
    const pending = await createPending(author);
    expect(
      await whoGets(`article:${articleId}`, `revision:${pending}`, `revision:${draft}`),
    ).toEqual([EVERYONE, EVERYONE, AUTHOR]);
  });

  it('opinions and clusters by the visibility of the cluster', async () => {
    const [open, shared, closed] = [
      await createOpinion('Public'),
      await createOpinion('Shared'),
      await createOpinion('Private'),
    ];
    const hidden = await createOpinion('Public', false);
    expect(
      await whoGets(
        ...[open, shared, closed].flatMap(({ opinion, cluster }) => [opinion, cluster]),
        hidden.opinion,
      ),
    ).toEqual([EVERYONE, EVERYONE, SHARED, SHARED, AUTHOR, AUTHOR, AUTHOR]);
  });

  it('the catalog for everyone, and print lists for their owner', async () => {
    const topic = await db().topic.create({ data: { text: randomUUID() } });
    const sage = await db().sage.create({ data: { text: randomUUID() } });
    const book = randomUUID();
    const source = { book, label: `${book} א׳`, path: book, bookIndex: 900_001 };
    await createManySources([
      { ...source, id: `${book}.2`, sourceIndex: 1 },
      { ...source, id: `${book}.1`, sourceIndex: 0 },
    ]);
    const { id: list } = await createPrintList({
      user: author,
      settings: { articleIds: [articleId] },
    });
    expect(
      await whoGets(
        `topic:${topic.id}`,
        `sage:${sage.id}`,
        `source-book:${book}`,
        `print-list:${list}`,
      ),
    ).toEqual([EVERYONE, EVERYONE, EVERYONE, AUTHOR]);

    const { items, removed } = await sync(author);
    expect(removed.size).toBe(0);
    const { markdown } = items.get(`source-book:${book}`)!;
    expect(markdown.indexOf(`${book}.1`)).toBeLessThan(markdown.indexOf(`${book}.2`));
    expect(items.get(`print-list:${list}`)!.markdown).toMatch(/- \[\[articles\//);
  });

  it('every item once, over many pages', async () => {
    await db().topic.createMany({
      data: Array.from({ length: 250 }, () => ({ text: randomUUID() })),
    });
    const { items, pages, received } = await sync(null);
    expect(pages).toBeGreaterThan(2);
    expect(received).toBe(items.size);
    const topics = [...items.keys()].filter((key) => key.startsWith('topic:'));
    expect(topics).toHaveLength(await db().topic.count());
  });
});

describe('a sync of what changed', () => {
  it('removes an opinion that was deleted', async () => {
    const { opinion, responseId } = await createOpinion('Public');
    const { until, items } = await sync(stranger);
    expect(items.has(opinion)).toBe(true);

    await deleteOpinionResponse({ user: author, responseId });
    const next = await sync(stranger, until);
    expect(next.items.has(opinion)).toBe(false);
    expect(next.removed.has(removalHash(opinion))).toBe(true);
  });

  it('removes an opinion that was hidden, but not from its author', async () => {
    const { opinion, responseId } = await createOpinion('Public');
    const { until } = await sync(stranger);
    await updateOpinionResponse({ user: author, responseId, published: false });

    const [other, own] = [await sync(stranger, until), await sync(author, until)];
    expect(other.removed.has(removalHash(opinion))).toBe(true);
    expect(own.items.get(opinion)!.markdown).toContain('published: false');
    expect(own.removed.has(removalHash(opinion))).toBe(false);
  });

  it('follows the access list, both ways', async () => {
    const { opinion, cluster } = await createOpinion('Shared');
    const clusterId = cluster.split(':')[1];
    const share = (accessUserIds: string[]) =>
      updateOpinionCluster({ user: author, clusterId, accessUserIds });
    const { until } = await sync(friend);

    await share([stranger.id]);
    const lost = await sync(friend, until);
    expect([opinion, cluster].every((key) => lost.removed.has(removalHash(key)))).toBe(true);
    const gained = await sync(stranger, until);
    expect([opinion, cluster].every((key) => gained.items.has(key))).toBe(true);
  });

  it('starts a minute early, and leaves out what is older', async () => {
    const texts = [randomUUID(), randomUUID()];
    const [recent, old] = [
      await db().topic.create({ data: { text: texts[0] } }),
      await db().topic.create({ data: { text: texts[1] } }),
    ];
    const { until } = await sync(null);
    const move = (entityId: string, seconds: number) =>
      db().exportChange.update({
        where: { entityType_entityId: { entityType: 'Topic', entityId } },
        data: { changedAt: new Date(until.getTime() - seconds * 1000) },
      });
    await move(recent.id, 50);
    await move(old.id, 70);

    const { items } = await sync(null, until);
    expect(items.has(`topic:${recent.id}`)).toBe(true);
    expect(items.has(`topic:${old.id}`)).toBe(false);
  });

  it('never claims to reach later than now', async () => {
    const { until } = await exportChanges({
      since: null,
      until: new Date('2100-01-01'),
      after: null,
      viewerId: null,
      siteUrl,
    });
    expect(until.getTime()).toBeLessThan(Date.now() + 60_000);
  });
});

describe('one revision', () => {
  it('is reported as missing when it is a draft of someone else', async () => {
    const { revisionId } = await createRevision({ user: author, title: 'טיוטה' });
    const markdown = (viewer: DomainUser | null) =>
      exportRevisionMarkdown(revisionId, { viewerId: viewer?.id ?? null, siteUrl });
    expect(await markdown(author)).toContain('status: "Draft"');
    for (const viewer of [null, friend, stranger]) {
      await expect(markdown(viewer)).rejects.toMatchObject({ kind: 'NOT_FOUND' });
      const json = exportRevisionDocument(revisionId, viewer?.id ?? null);
      await expect(json).rejects.toMatchObject({ kind: 'NOT_FOUND' });
    }
  });

  it('links to topics that exist, and shows an image only when it may be seen', async () => {
    const topic = await db().topic.create({ data: { text: randomUUID() } });
    const { revisionId } = await createRevision({ user: author, title: 'תמונה' });
    const url = `/uploads/images/${randomUUID()}.png`;
    const image = await createImage({ revisionId, url, uploadedByUserId: author.id });
    const content = paragraph('א');
    await updateRevision({
      user: author,
      revisionId,
      title: 'תמונה',
      content: {
        ...content,
        content: [
          ...content.content,
          { type: 'uploadedImage', attrs: { imageId: image.id, src: url } },
        ],
      },
      snapshot: { topicsSnapshot: [topic] },
    });
    await db().articleRevision.update({ where: { id: revisionId }, data: { status: 'Pending' } });

    const own = await exportRevisionMarkdown(revisionId, { viewerId: author.id, siteUrl });
    expect(own).toContain(`![תמונה](${siteUrl}${url})`);
    expect(own).toContain(`topics: ["[[topics/${topic.text}]]"]`);
    const other = await exportRevisionMarkdown(revisionId, { viewerId: null, siteUrl });
    expect(other).not.toContain(url);

    const document = await exportRevisionDocument(revisionId, null);
    expect(document.content.content?.map(({ block }) => block)).toEqual([1, 2]);
    expect(document.imageStatuses).toEqual({ [image.id]: 'PendingApproval' });
  });
});
