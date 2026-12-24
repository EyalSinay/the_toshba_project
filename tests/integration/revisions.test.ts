import { describe, expect, it } from 'vitest';
import { createAgreement } from '@/application/agreement/create-agreement';
import { approveImage } from '@/application/image/approve-image';
import { approveMinorChange } from '@/application/minor-change/approve-minor-change';
import { requestMinorChange } from '@/application/minor-change/request-minor-change';
import { approveRevision } from '@/application/revision/approve-revision';
import { deleteDraft } from '@/application/revision/delete-draft';
import { createRevision } from '@/application/revision/create-revision';
import { rejectRevision } from '@/application/revision/reject-revision';
import { retractRevision } from '@/application/revision/retract-revision';
import { reportMissingSource } from '@/application/revision/report-missing-source';
import { submitRevision } from '@/application/revision/submit-revision';
import { updateRevision } from '@/application/revision/update-revision';
import { createImage, listPendingImages } from '@/db/image-repository';
import { db } from '@/db/prisma';
import { findRevisionById } from '@/db/revision-repository';
import { textVersion } from '@/domain/revision/text-version';
import { SYSTEM_CONFIG } from '@/lib/config';
import { readStoredImage, storeImage } from '@/lib/image-storage';
import { createPending, createPublished, createUser, paragraph, race, statusOf } from './fixtures';

const agree = async (revisionId: string) =>
  createAgreement({ user: await createUser(), userName: 'בודק', revisionId });

/** Agreements that are already there when a test starts. */
async function seedAgreements(revisionId: string, count: number) {
  for (let i = 0; i < count; i++) {
    await db().agreement.create({ data: { revisionId, userId: (await createUser()).id } });
  }
}

describe('approval', () => {
  it('publishes a first revision as a new article', async () => {
    const { revisionId, articleId } = await createPublished(await createUser());
    const article = await db().article.findUniqueOrThrow({ where: { id: articleId } });
    expect(article.currentRevisionId).toBe(revisionId);
    expect(article.title).toBe('שבת');
    expect(await statusOf(revisionId)).toBe('Approved');
  });

  it('gives articles with the same title different slugs, also at the same moment', async () => {
    const admin = await createUser('Admin');
    const [first, second] = [
      await createPending(await createUser()),
      await createPending(await createUser()),
    ];
    const result = await race(
      () => approveRevision({ user: admin, revisionId: first }),
      () => approveRevision({ user: admin, revisionId: second }),
    );
    expect(result.succeeded).toBe(2);
  });

  it('rejects competing proposals and makes competing drafts obsolete', async () => {
    const { articleId } = await createPublished(await createUser());
    const competing = await createPending(await createUser(), articleId);
    const draft = await createRevision({ user: await createUser(), articleId });
    const approved = await createPending(await createUser(), articleId);

    await approveRevision({ user: await createUser('Senior'), revisionId: approved });

    expect(await statusOf(competing)).toBe('Rejected');
    expect(await statusOf(draft.revisionId)).toBe('Obsolete');
    const article = await db().article.findUniqueOrThrow({ where: { id: articleId } });
    expect(article.currentRevisionId).toBe(approved);
  });

  it('lets one of two competing approvals win', async () => {
    const admin = await createUser('Admin');
    const { articleId } = await createPublished(await createUser());
    const [first, second] = [
      await createPending(await createUser(), articleId),
      await createPending(await createUser(), articleId),
    ];
    const result = await race(
      () => approveRevision({ user: admin, revisionId: first }),
      () => approveRevision({ user: admin, revisionId: second }),
    );
    expect(result).toEqual({ succeeded: 1, kinds: ['CONFLICT'] });
    expect([await statusOf(first), await statusOf(second)].sort()).toEqual([
      'Approved',
      'Rejected',
    ]);
  });

  it('leaves no proposal open that was created or submitted meanwhile', async () => {
    const admin = await createUser('Admin');
    const { articleId } = await createPublished(await createUser());
    for (let round = 0; round < 5; round++) {
      const approved = await createPending(await createUser(), articleId);
      const [submitter, creator] = [await createUser(), await createUser()];
      const draft = await createRevision({ user: submitter, articleId });
      await race(
        () => approveRevision({ user: admin, revisionId: approved }),
        () => submitRevision({ user: submitter, revisionId: draft.revisionId }),
        () => createRevision({ user: creator, articleId }),
      );

      expect(await statusOf(approved)).toBe('Approved');
      expect(['Rejected', 'Obsolete']).toContain(await statusOf(draft.revisionId));
      const created = await db().articleRevision.findFirstOrThrow({
        where: { articleId, createdByUserId: creator.id },
      });
      // It either came first and lost, or starts from the text that won.
      if (created.status !== 'Obsolete') {
        expect(created.content).toEqual((await findRevisionById(approved))!.content);
      }
    }
  });

  it('lets one of an approval and a rejection win', async () => {
    const admin = await createUser('Admin');
    const revisionId = await createPending(await createUser());
    const result = await race(
      () => approveRevision({ user: admin, revisionId }),
      () => rejectRevision({ user: admin, revisionId }),
    );
    expect(result).toEqual({ succeeded: 1, kinds: ['CONFLICT'] });
  });

  it('is refused to a regular user and leaves nothing behind', async () => {
    const revisionId = await createPending(await createUser());
    await expect(approveRevision({ user: await createUser(), revisionId })).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    });
    expect(await statusOf(revisionId)).toBe('Pending');
  });
});

describe('agreements', () => {
  it('approve the revision once, when the last ones arrive together', async () => {
    const revisionId = await createPending(await createUser());
    await seedAgreements(revisionId, SYSTEM_CONFIG.AGREEMENT_THRESHOLD - 1);

    const result = await race(
      () => agree(revisionId),
      () => agree(revisionId),
      () => agree(revisionId),
    );

    expect(result).toEqual({ succeeded: 1, kinds: ['CONFLICT', 'CONFLICT'] });
    expect(await statusOf(revisionId)).toBe('Approved');
    const approvals = await db().auditLog.count({
      where: { action: 'REVISION_APPROVED', entityId: revisionId },
    });
    expect(approvals).toBe(1);
  });

  it('count a user once', async () => {
    const user = await createUser();
    const revisionId = await createPending(await createUser());
    const add = () => createAgreement({ user, userName: 'בודק', revisionId });
    expect(await race(add, add)).toEqual({ succeeded: 1, kinds: ['CONFLICT'] });
  });

  it('are removed when the author edits or takes the revision back', async () => {
    const author = await createUser();
    const revisionId = await createPending(author);
    const count = () => db().agreement.count({ where: { revisionId } });

    await agree(revisionId);
    await updateRevision({ user: author, revisionId, title: 'שבת', snapshot: {} });
    expect(await count()).toBe(0);

    await agree(revisionId);
    await retractRevision({ user: author, revisionId });
    expect(await count()).toBe(0);
    expect(await statusOf(revisionId)).toBe('Draft');
  });
});

describe('a decision on a text that has changed since', () => {
  const versionOf = async (revisionId: string) =>
    textVersion((await findRevisionById(revisionId))!);

  it('is refused, for an approval and for an agreement', async () => {
    const author = await createUser();
    const admin = await createUser('Admin');
    const revisionId = await createPending(author);
    const version = await versionOf(revisionId);
    await updateRevision({ user: author, revisionId, title: 'שונה', snapshot: {} });

    await expect(approveRevision({ user: admin, revisionId, version })).rejects.toMatchObject({
      kind: 'CONFLICT',
    });
    await expect(
      createAgreement({ user: await createUser(), userName: 'בודק', revisionId, version }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' });

    // An agreement of someone else isn't a change of the text.
    const current = await versionOf(revisionId);
    await agree(revisionId);
    await approveRevision({ user: admin, revisionId, version: current });
    expect(await statusOf(revisionId)).toBe('Approved');
  });

  it('is refused for a minor change, also when the revision under it changed', async () => {
    const author = await createUser();
    const actingUser = await createUser('Moderator');
    const revisionId = await createPending(author);
    const request = await requestMinorChange({ user: author, revisionId, title: 'מוצע' });
    const version = textVersion(request, (await findRevisionById(revisionId))!);
    await updateRevision({ user: author, revisionId, title: 'שונה', snapshot: {} });

    await expect(
      approveMinorChange({ actingUser, requestId: request.id, version }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' });
    await approveMinorChange({
      actingUser,
      requestId: request.id,
      version: textVersion(request, (await findRevisionById(revisionId))!),
    });
    expect((await findRevisionById(revisionId))!.title).toBe('מוצע');
  });
});

describe('a draft', () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  async function createDraftWithImage(user: Awaited<ReturnType<typeof createUser>>) {
    const { revisionId } = await createRevision({ user, title: 'שבת' });
    const url = await storeImage(PNG, 'png');
    const image = await createImage({ revisionId, url, uploadedByUserId: user.id });
    const isStored = async () => (await readStoredImage(url.split('/').pop()!)) !== null;
    return { revisionId, imageId: image.id, isStored };
  }

  it('keeps its images from the reviewers until it is submitted', async () => {
    const user = await createUser();
    const actingUser = await createUser('Moderator');
    const { revisionId, imageId } = await createDraftWithImage(user);
    const isListed = async () => (await listPendingImages()).some(({ id }) => id === imageId);

    expect(await isListed()).toBe(false);
    await expect(approveImage({ actingUser, imageId })).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    });

    await submitRevision({ user, revisionId });
    expect(await isListed()).toBe(true);
    await approveImage({ actingUser, imageId });

    await retractRevision({ user, revisionId });
    await deleteDraft({ user, revisionId });
  });

  it('takes its image files with it when it is deleted', async () => {
    const user = await createUser();
    const { revisionId, isStored } = await createDraftWithImage(user);
    expect(await isStored()).toBe(true);
    await deleteDraft({ user, revisionId });
    expect(await isStored()).toBe(false);
  });
});

describe('a missing source', () => {
  it('may be cited by whoever may propose a minor change', async () => {
    const revisionId = await createPending(await createUser());
    const report = async (role: 'User' | 'Senior') =>
      reportMissingSource({
        user: await createUser(role),
        revisionId,
        citationNumber: 1,
        text: 'כתב יד',
      });
    await expect(report('User')).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    await expect(report('Senior')).resolves.toBeDefined();
  });
});

describe('one active revision per article', () => {
  it('holds for two requests at once', async () => {
    const user = await createUser();
    const { articleId } = await createPublished(await createUser());
    const create = () => createRevision({ user, articleId });
    expect(await race(create, create)).toEqual({ succeeded: 1, kinds: ['CONFLICT'] });
  });
});

describe('minor changes', () => {
  it('update the revision and keep its agreements', async () => {
    const author = await createUser();
    const revisionId = await createPending(author);
    await agree(revisionId);
    const request = await requestMinorChange({
      user: author,
      revisionId,
      content: paragraph('נוסח מתוקן'),
    });

    await approveMinorChange({
      actingUser: await createUser('Moderator'),
      requestId: request.id,
    });

    const revision = await db().articleRevision.findUniqueOrThrow({ where: { id: revisionId } });
    expect(revision.content).toEqual(paragraph('נוסח מתוקן'));
    expect(revision.status).toBe('Pending');
    expect(await db().agreement.count({ where: { revisionId } })).toBe(1);
  });

  it('are closed when the revision is decided on', async () => {
    const author = await createUser();
    const revisionId = await createPending(author);
    const { id } = await requestMinorChange({ user: author, revisionId });
    await approveRevision({ user: await createUser('Admin'), revisionId });

    const request = await db().minorChangeRequest.findUniqueOrThrow({ where: { id } });
    expect(request.status).toBe('Rejected');
    await expect(
      approveMinorChange({ actingUser: await createUser('Admin'), requestId: id }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' });
  });

  it('allow one open request at a time', async () => {
    const author = await createUser();
    const revisionId = await createPending(author);
    const request = () => requestMinorChange({ user: author, revisionId });
    expect(await race(request, request)).toEqual({ succeeded: 1, kinds: ['CONFLICT'] });
  });
});
