import { generateSlug, resolveSlugConflict } from '@/domain/article/slug';
import { extractMinBookAndSourceIndex } from '@/domain/article/snapshot-stats';
import { getCompetingRevisionPolicy } from '@/domain/revision/approval';
import {
  createArticle,
  listSlugsStartingWith,
  updateArticleCurrentRevision,
} from '@/db/article-repository';
import { createAuditLog, createAuditLogs } from '@/db/audit-log-repository';
import { lockSlugGeneration } from '@/db/locks';
import { rejectPendingRequestsOfRevisions } from '@/db/minor-change-repository';
import { createNotification, createNotifications } from '@/db/notification-repository';
import {
  changeStatusOfOtherRevisions,
  linkRevisionToArticle,
  updateRevisionStatus,
  type DbRevision,
} from '@/db/revision-repository';

export interface PerformApprovalInput {
  /** Must be Pending, and locked by the caller's transaction. */
  revision: DbRevision;
  /** The approving admin, or the user whose agreement reached the threshold. */
  actingUserId: string;
  trigger: 'manual' | 'agreement_threshold';
  isMinorChange: boolean;
}

/**
 * All side-effects of an approval, shared by manual and automatic approval.
 * Must run inside `withTransaction`, after `lockRevisionAndArticle`.
 */
export async function performApproval(input: PerformApprovalInput): Promise<void> {
  const { revision, actingUserId, trigger, isMinorChange } = input;

  await updateRevisionStatus(revision.id, 'Approved');
  // An approved revision is immutable, so its open minor change can't be applied.
  await rejectPendingRequestsOfRevisions([revision.id]);

  const articleId = await publishToArticle(revision);

  if (getCompetingRevisionPolicy(isMinorChange) === 'reject') {
    await closeCompetingRevisions({
      articleId,
      approvedRevisionId: revision.id,
      actingUserId,
      from: 'Pending',
      to: 'Rejected',
      auditAction: 'REVISION_AUTO_REJECTED',
      notificationType: 'REVISION_REJECTED',
      message: 'הגרסה שלך נדחתה כיוון שגרסה מתחרה אושרה',
    });
  }
  await closeCompetingRevisions({
    articleId,
    approvedRevisionId: revision.id,
    actingUserId,
    from: 'Draft',
    to: 'Obsolete',
    auditAction: 'REVISION_OBSOLETED',
    notificationType: 'REVISION_OBSOLETED',
    message: 'הטיוטה שלך הפכה למיושנת כיוון שגרסה מתחרה אושרה',
  });

  await createAuditLog({
    action: 'REVISION_APPROVED',
    entityType: 'ArticleRevision',
    entityId: revision.id,
    userId: actingUserId,
    metadata: { articleId, isMinorChange, trigger },
  });
  await createNotification({
    userId: revision.createdByUserId,
    type: 'REVISION_APPROVED',
    entityType: 'ArticleRevision',
    entityId: revision.id,
    message: 'הגרסה שלך אושרה',
  });
}

/** Makes the revision its article's current one, creating the article if needed. */
async function publishToArticle(revision: DbRevision): Promise<string> {
  const { minBookIndex, minStartSourceIndex } = extractMinBookAndSourceIndex(
    revision.snapshot.sourcesSnapshot,
  );

  if (revision.articleId) {
    await updateArticleCurrentRevision(
      revision.articleId,
      revision.id,
      revision.snapshotId,
      revision.title,
      minBookIndex,
      minStartSourceIndex,
    );
    return revision.articleId;
  }

  await lockSlugGeneration();
  const baseSlug = generateSlug(revision.title);
  const slug = resolveSlugConflict(baseSlug, new Set(await listSlugsStartingWith(baseSlug)));
  const article = await createArticle({
    title: revision.title,
    slug,
    currentRevisionId: revision.id,
    snapshotId: revision.snapshotId,
    createdByUserId: revision.createdByUserId,
    minBookIndex,
    minStartSourceIndex,
  });
  await linkRevisionToArticle(revision.id, article.id);
  return article.id;
}

async function closeCompetingRevisions(input: {
  articleId: string;
  approvedRevisionId: string;
  actingUserId: string;
  from: 'Pending' | 'Draft';
  to: 'Rejected' | 'Obsolete';
  auditAction: string;
  notificationType: string;
  message: string;
}): Promise<void> {
  const { articleId, approvedRevisionId, from, to } = input;
  const closed = await changeStatusOfOtherRevisions({
    articleId,
    exceptRevisionId: approvedRevisionId,
    from,
    to,
  });
  if (closed.length === 0) return;

  if (from === 'Pending') await rejectPendingRequestsOfRevisions(closed.map(({ id }) => id));
  await createAuditLogs(
    closed.map(({ id }) => ({
      action: input.auditAction,
      entityType: 'ArticleRevision',
      entityId: id,
      userId: input.actingUserId,
      metadata: { reason: 'competing_revision_approved', approvedRevisionId },
    })),
  );
  await createNotifications(
    closed.map(({ id, createdByUserId }) => ({
      userId: createdByUserId,
      type: input.notificationType,
      entityType: 'ArticleRevision',
      entityId: id,
      message: input.message,
    })),
  );
}
