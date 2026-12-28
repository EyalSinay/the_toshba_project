import type { ExportItemRef, ExportItemType } from '@/domain/export/item-type';
import { Prisma } from './generated/prisma/client';
import type { ExportEntityType } from './generated/prisma/enums';
import { db } from './prisma';

const ENTITY_TYPES: Record<ExportItemType, ExportEntityType> = {
  article: 'Article',
  revision: 'Revision',
  opinion: 'Opinion',
  cluster: 'Cluster',
  topic: 'Topic',
  sage: 'Sage',
  'print-list': 'PrintList',
  'source-book': 'SourceBook',
};
const ITEM_TYPES = Object.fromEntries(
  Object.entries(ENTITY_TYPES).map(([item, entity]) => [entity, item]),
) as Record<ExportEntityType, ExportItemType>;

/** The place of an item in the log, which is ordered by time. */
export interface ExportChangeRef extends ExportItemRef {
  changedAt: Date;
}

export interface ExportChangePage {
  /** Identifies this database. It changes when the database is created anew. */
  datasetId: string;
  /** The end of the searched time range, by the clock of the database. */
  until: Date;
  changes: ExportChangeRef[];
}

interface ChangeRow {
  datasetId: string;
  until: Date;
  entityType: ExportEntityType | null;
  entityId: string;
  changedAt: Date;
}

const utc = (date: Date) => Prisma.sql`(${date.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;

/**
 * Up to `limit` items whose last change is in the range, oldest first. The end
 * of the range is never later than now, or changes yet to come would be taken
 * for ones that were already sent. All in one query, also when nothing changed.
 */
export async function readExportChanges(opts: {
  from: Date | null;
  until: Date | null;
  after: ExportChangeRef | null;
  limit: number;
}): Promise<ExportChangePage> {
  const { from, until, after, limit } = opts;
  const now = Prisma.sql`date_trunc('milliseconds', now() AT TIME ZONE 'UTC')`;
  const rows = await db().$queryRaw<ChangeRow[]>(Prisma.sql`
    SELECT d."id" AS "datasetId", w."until", c."entityType"::text, c."entityId", c."changedAt"
    FROM "Dataset" d
    CROSS JOIN (SELECT ${until ? Prisma.sql`LEAST(${utc(until)}, ${now})` : now} AS "until") w
    LEFT JOIN LATERAL (
      SELECT * FROM "ExportChange" e
      WHERE e."changedAt" <= w."until"
      ${from ? Prisma.sql`AND e."changedAt" >= ${utc(from)}` : Prisma.empty}
      ${
        after
          ? Prisma.sql`AND (e."changedAt", e."entityType", e."entityId") >
              (${utc(after.changedAt)}, ${ENTITY_TYPES[after.type]}::"ExportEntityType", ${after.id})`
          : Prisma.empty
      }
      ORDER BY e."changedAt", e."entityType", e."entityId"
      LIMIT ${limit}
    ) c ON TRUE
    ORDER BY c."changedAt", c."entityType", c."entityId"
  `);
  if (rows.length === 0) throw new Error('The Dataset table has no row');

  return {
    datasetId: rows[0].datasetId,
    until: rows[0].until,
    changes: rows.flatMap(({ entityType, entityId, changedAt }) =>
      entityType ? [{ type: ITEM_TYPES[entityType], id: entityId, changedAt }] : [],
    ),
  };
}
