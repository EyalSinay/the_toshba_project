import { generateSlug, resolveSlugConflict } from '@/domain/article/slug';
import { extractMinBookAndSourceIndex } from '@/domain/article/snapshot-stats';
import { getCompetingRevisionPolicy } from '@/domain/revision/approval';
import {
  createArticle,
  listSlugsStartingWith,
  updateArticleCurrentRevision,
} from '@/db/article-repository';
import { createAuditLog } from '@/db/audit-log-repository';
import { lockSlugGeneration } from '@/db/locks';
import { createNotification } from '@/db/notification-repository';
import {
  linkRevisionToArticle,
  listDraftRevisionsByArticle,
  listPendingRevisionsByArticle,
  updateRevisionStatus,
  type DbRevision,
} from '@/db/revision-repository';
import { closePendingMinorChange } from './_close-pending-minor-change';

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
 * Must run inside `withTransaction`, after `lockRevisionForApproval`.
 */
export async function performApproval(input: PerformApprovalInput): Promise<void> {
  const { revision, actingUserId, trigger, isMinorChange } = input;

  await updateRevisionStatus(revision.id, 'Approved');
  // An approved revision is immutable, so its open minor change can't be applied.
  await closePendingMinorChange(revision.id);

  const articleId = await publishToArticle(revision);

  if (getCompetingRevisionPolicy(isMinorChange) === 'reject') {
    await closeCompetingRevisions({
      competing: await listPendingRevisionsByArticle(articleId),
      approvedRevisionId: revision.id,
      actingUserId,
      status: 'Rejected',
      auditAction: 'REVISION_AUTO_REJECTED',
      notificationType: 'REVISION_REJECTED',
      message: 'הגרסה שלך נדחתה כיוון שגרסה מתחרה אושרה',
    });
  }
  await closeCompetingRevisions({
    competing: await listDraftRevisionsByArticle(articleId),
    approvedRevisionId: revision.id,
    actingUserId,
    status: 'Obsolete',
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
  competing: DbRevision[];
  approvedRevisionId: string;
  actingUserId: string;
  status: 'Rejected' | 'Obsolete';
  auditAction: string;
  notificationType: string;
  message: string;
}): Promise<void> {
  for (const competitor of input.competing) {
    if (competitor.id === input.approvedRevisionId) continue;
    await updateRevisionStatus(competitor.id, input.status);
    await closePendingMinorChange(competitor.id);
    await createAuditLog({
      action: input.auditAction,
      entityType: 'ArticleRevision',
      entityId: competitor.id,
      userId: input.actingUserId,
      metadata: {
        reason: 'competing_revision_approved',
        approvedRevisionId: input.approvedRevisionId,
      },
    });
    await createNotification({
      userId: competitor.createdByUserId,
      type: input.notificationType,
      entityType: 'ArticleRevision',
      entityId: competitor.id,
      message: input.message,
    });
  }
}
