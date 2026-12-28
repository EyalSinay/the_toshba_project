import { badRequest, notFound } from '@/domain/errors';
import type { ContentNode } from '@/domain/content/document';
import type { SnapshotInput, TagEntry } from '@/domain/content/snapshot';
import { Prisma } from './generated/prisma/client';
import { fromJson, toJson } from './json';
import { db, withTransaction } from './prisma';

interface MergeKindConfig {
  /** AuditLog action name. */
  auditAction: 'TOPICS_MERGED' | 'SAGES_MERGED';
  /** AuditLog entityType. */
  entityType: 'Topic' | 'Sage';
  /** Field name in ArticleSnapshot JSON ("topicsSnapshot" / "sagesSnapshot"). */
  snapshotField: 'topicsSnapshot' | 'sagesSnapshot';
  /** TipTap node type for inline mentions ("topicMark" / "sageMark"). */
  markType: 'topicMark' | 'sageMark';
  /** Attr key holding the entity id on the mark node. */
  idAttr: 'topicId' | 'sageId';
  /** Attr key holding the display text on the mark node. */
  textAttr: 'topicText' | 'sageText';
  loadById: (id: string) => Promise<{ id: string; text: string } | null>;
  /** What it resolves to is not used. */
  deleteById: (id: string) => Promise<unknown>;
}

const TOPIC_KIND: MergeKindConfig = {
  auditAction: 'TOPICS_MERGED',
  entityType: 'Topic',
  snapshotField: 'topicsSnapshot',
  markType: 'topicMark',
  idAttr: 'topicId',
  textAttr: 'topicText',
  loadById: (id) => db().topic.findUnique({ where: { id }, select: { id: true, text: true } }),
  deleteById: (id) => db().topic.delete({ where: { id } }),
};

const SAGE_KIND: MergeKindConfig = {
  auditAction: 'SAGES_MERGED',
  entityType: 'Sage',
  snapshotField: 'sagesSnapshot',
  markType: 'sageMark',
  idAttr: 'sageId',
  textAttr: 'sageText',
  loadById: (id) => db().sage.findUnique({ where: { id }, select: { id: true, text: true } }),
  deleteById: (id) => db().sage.delete({ where: { id } }),
};

export interface MergeEntityInput {
  victimId: string;
  winnerId: string;
  actingUserId: string;
}

export interface MergeEntityResult {
  victimId: string;
  victimText: string;
  winnerId: string;
  winnerText: string;
  affectedSnapshots: number;
  affectedRevisions: number;
}

/** Replaces the victim with the winner, which stays listed once. */
function remapEntries(
  entries: TagEntry[],
  victimId: string,
  winner: TagEntry,
): { changed: boolean; value: TagEntry[] } {
  const byId = new Map<string, TagEntry>();
  for (const entry of entries) {
    const next = entry.id === victimId || entry.id === winner.id ? winner : entry;
    if (!byId.has(next.id)) byId.set(next.id, { id: next.id, text: next.text });
  }
  return { changed: entries.some(({ id }) => id === victimId), value: [...byId.values()] };
}

function rewriteContentMarks(
  node: ContentNode,
  cfg: MergeKindConfig,
  victimId: string,
  winner: TagEntry,
): { changed: boolean; value: ContentNode } {
  if (node.type === cfg.markType && node.attrs?.[cfg.idAttr] === victimId) {
    const attrs = { ...node.attrs, [cfg.idAttr]: winner.id, [cfg.textAttr]: winner.text };
    return { changed: true, value: { ...node, attrs } };
  }

  const children = node.content?.map((child) => rewriteContentMarks(child, cfg, victimId, winner));
  if (!children?.some(({ changed }) => changed)) return { changed: false, value: node };
  return { changed: true, value: { ...node, content: children.map(({ value }) => value) } };
}

/**
 * Rows whose JSON column holds the id as a value. Only these are loaded and
 * rewritten; whether the id really names the merged entity is checked there.
 */
async function findIdsMentioning(
  entityId: string,
  table: 'ArticleSnapshot' | 'ArticleRevision' | 'MinorChangeRequest' | 'OpinionResponse',
  ...columns: Array<MergeKindConfig['snapshotField'] | 'content' | 'snapshotData'>
): Promise<string[]> {
  const mentions = columns.map(
    (column) => Prisma.sql`position(${`"${entityId}"`} in ${Prisma.raw(`"${column}"`)}::text) > 0`,
  );
  const rows = await db().$queryRaw<{ id: string }[]>`
    SELECT "id" FROM ${Prisma.raw(`"${table}"`)} WHERE ${Prisma.join(mentions, ' OR ')}`;
  return rows.map((row) => row.id);
}

async function mergeEntity(
  cfg: MergeKindConfig,
  input: MergeEntityInput,
): Promise<MergeEntityResult> {
  if (input.victimId === input.winnerId) {
    throw badRequest('לא ניתן למזג פריט עם עצמו');
  }

  return withTransaction(async () => {
    // Texts are read, rewritten and written back. An author's save in between
    // would be lost, so writers wait. Readers don't.
    await db().$executeRaw`
      LOCK TABLE "ArticleRevision", "ArticleSnapshot", "MinorChangeRequest", "OpinionResponse"
      IN SHARE ROW EXCLUSIVE MODE`;
    const winner = await cfg.loadById(input.winnerId);
    if (!winner) throw notFound('פריט היעד למיזוג לא נמצא');
    const victim = await cfg.loadById(input.victimId);
    if (!victim) throw notFound('הפריט למיזוג לא נמצא');

    const snapshots = await db().articleSnapshot.findMany({
      where: {
        id: { in: await findIdsMentioning(victim.id, 'ArticleSnapshot', cfg.snapshotField) },
      },
      select: { id: true, topicsSnapshot: true, sagesSnapshot: true },
    });

    let affectedSnapshots = 0;
    for (const snap of snapshots) {
      const entries = fromJson<TagEntry[]>(snap[cfg.snapshotField]);
      const { changed, value } = remapEntries(entries, input.victimId, winner);
      if (!changed) continue;
      await db().articleSnapshot.update({
        where: { id: snap.id },
        data: { [cfg.snapshotField]: toJson(value) },
      });
      affectedSnapshots += 1;
    }

    const revisions = await db().articleRevision.findMany({
      where: { id: { in: await findIdsMentioning(victim.id, 'ArticleRevision', 'content') } },
      select: { id: true, content: true },
    });

    let affectedRevisions = 0;
    for (const rev of revisions) {
      const content = fromJson<ContentNode>(rev.content);
      const { changed, value } = rewriteContentMarks(content, cfg, input.victimId, winner);
      if (!changed) continue;
      await db().articleRevision.update({
        where: { id: rev.id },
        data: { content: toJson(value) },
      });
      affectedRevisions += 1;
    }

    // A pending minor change is copied into its revision on approval, so it
    // must not bring the deleted entity back.
    const requests = await db().minorChangeRequest.findMany({
      where: {
        status: 'Pending',
        id: {
          in: await findIdsMentioning(victim.id, 'MinorChangeRequest', 'content', 'snapshotData'),
        },
      },
      select: { id: true, content: true, snapshotData: true },
    });
    for (const request of requests) {
      const text = fromJson<ContentNode | null>(request.content);
      const content = rewriteContentMarks(text ?? {}, cfg, input.victimId, winner);
      const snapshotData = fromJson<SnapshotInput | null>(request.snapshotData);
      const entries = remapEntries(snapshotData?.[cfg.snapshotField] ?? [], input.victimId, winner);
      if (!content.changed && !entries.changed) continue;
      await db().minorChangeRequest.update({
        where: { id: request.id },
        data: {
          ...(content.changed ? { content: toJson(content.value) } : {}),
          ...(entries.changed
            ? { snapshotData: toJson({ ...snapshotData, [cfg.snapshotField]: entries.value }) }
            : {}),
        },
      });
    }

    const opinions = await db().opinionResponse.findMany({
      where: { id: { in: await findIdsMentioning(victim.id, 'OpinionResponse', 'content') } },
      select: { id: true, content: true },
    });
    for (const opinion of opinions) {
      const content = fromJson<ContentNode>(opinion.content);
      const { changed, value } = rewriteContentMarks(content, cfg, input.victimId, winner);
      if (!changed) continue;
      await db().opinionResponse.update({
        where: { id: opinion.id },
        data: { content: toJson(value) },
      });
    }

    await cfg.deleteById(input.victimId);

    await db().auditLog.create({
      data: {
        action: cfg.auditAction,
        entityType: cfg.entityType,
        entityId: winner.id,
        userId: input.actingUserId,
        metadata: {
          victimId: victim.id,
          victimText: victim.text,
          winnerId: winner.id,
          winnerText: winner.text,
          affectedSnapshots,
          affectedRevisions,
        },
      },
    });

    return {
      victimId: victim.id,
      victimText: victim.text,
      winnerId: winner.id,
      winnerText: winner.text,
      affectedSnapshots,
      affectedRevisions,
    };
  });
}

export function mergeTopicsTransaction(input: MergeEntityInput): Promise<MergeEntityResult> {
  return mergeEntity(TOPIC_KIND, input);
}

export function mergeSagesTransaction(input: MergeEntityInput): Promise<MergeEntityResult> {
  return mergeEntity(SAGE_KIND, input);
}
