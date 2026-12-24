import { badRequest, notFound } from '@/domain/errors';
import { Prisma } from './generated/prisma/client';
import { db, withTransaction } from './prisma';

interface SnapshotEntry {
  id: string;
  text: string;
}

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

function remapSnapshotArray(
  arr: unknown,
  victimId: string,
  winner: SnapshotEntry,
): { changed: boolean; value: SnapshotEntry[] } {
  if (!Array.isArray(arr)) return { changed: false, value: [] };
  let containsVictim = false;
  const seenIds = new Set<string>();
  const next: SnapshotEntry[] = [];
  for (const raw of arr) {
    if (raw && typeof raw === 'object' && 'id' in raw) {
      const item = raw as { id: unknown; text?: unknown };
      const id = typeof item.id === 'string' ? item.id : '';
      const text = typeof item.text === 'string' ? item.text : '';
      if (id === victimId) {
        containsVictim = true;
        if (!seenIds.has(winner.id)) {
          seenIds.add(winner.id);
          next.push({ id: winner.id, text: winner.text });
        }
      } else if (id === winner.id) {
        if (!seenIds.has(winner.id)) {
          seenIds.add(winner.id);
          next.push({ id: winner.id, text: winner.text });
        }
      } else if (id) {
        if (!seenIds.has(id)) {
          seenIds.add(id);
          next.push({ id, text });
        }
      }
    }
  }
  return { changed: containsVictim, value: next };
}

interface ContentNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: ContentNode[];
  [key: string]: unknown;
}

function rewriteContentMarks(
  node: unknown,
  cfg: MergeKindConfig,
  victimId: string,
  winner: SnapshotEntry,
): { changed: boolean; value: unknown } {
  if (!node || typeof node !== 'object') return { changed: false, value: node };
  const n = node as ContentNode;

  if (n.type === cfg.markType && n.attrs && n.attrs[cfg.idAttr] === victimId) {
    return {
      changed: true,
      value: {
        ...n,
        attrs: {
          ...n.attrs,
          [cfg.idAttr]: winner.id,
          [cfg.textAttr]: winner.text,
        },
      },
    };
  }

  if (Array.isArray(n.content)) {
    let childChanged = false;
    const newContent = n.content.map((child) => {
      const res = rewriteContentMarks(child, cfg, victimId, winner);
      if (res.changed) childChanged = true;
      return res.value as ContentNode;
    });
    if (childChanged) {
      return { changed: true, value: { ...n, content: newContent } };
    }
  }

  return { changed: false, value: node };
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
      select: { id: true, [cfg.snapshotField]: true },
    });

    let affectedSnapshots = 0;
    for (const snap of snapshots) {
      const arr = (snap as Record<string, unknown>)[cfg.snapshotField];
      const { changed, value } = remapSnapshotArray(arr, input.victimId, winner);
      if (!changed) continue;
      await db().articleSnapshot.update({
        where: { id: snap.id },
        data: { [cfg.snapshotField]: value },
      });
      affectedSnapshots += 1;
    }

    const revisions = await db().articleRevision.findMany({
      where: { id: { in: await findIdsMentioning(victim.id, 'ArticleRevision', 'content') } },
      select: { id: true, content: true },
    });

    let affectedRevisions = 0;
    for (const rev of revisions) {
      const { changed, value } = rewriteContentMarks(rev.content, cfg, input.victimId, winner);
      if (!changed) continue;
      await db().articleRevision.update({
        where: { id: rev.id },
        data: { content: value as object },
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
      const content = rewriteContentMarks(request.content, cfg, input.victimId, winner);
      const snapshotData = request.snapshotData as Record<string, unknown> | null;
      const entries = remapSnapshotArray(snapshotData?.[cfg.snapshotField], input.victimId, winner);
      if (!content.changed && !entries.changed) continue;
      await db().minorChangeRequest.update({
        where: { id: request.id },
        data: {
          ...(content.changed ? { content: content.value as object } : {}),
          ...(entries.changed
            ? { snapshotData: { ...snapshotData, [cfg.snapshotField]: entries.value } as object }
            : {}),
        },
      });
    }

    const opinions = await db().opinionResponse.findMany({
      where: { id: { in: await findIdsMentioning(victim.id, 'OpinionResponse', 'content') } },
      select: { id: true, content: true },
    });
    for (const opinion of opinions) {
      const { changed, value } = rewriteContentMarks(opinion.content, cfg, input.victimId, winner);
      if (!changed) continue;
      await db().opinionResponse.update({
        where: { id: opinion.id },
        data: { content: value as object },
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
