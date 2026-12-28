import type { JsonObject } from '@/domain/json';
import { toJson } from './json';
import { db } from './prisma';

interface AuditLogInput {
  action: string;
  entityType: string;
  entityId: string;
  userId: string;
  metadata?: JsonObject;
}

export async function createAuditLog(entry: AuditLogInput): Promise<void> {
  await createAuditLogs([entry]);
}

/** Writes all the entries in one query. */
export async function createAuditLogs(entries: AuditLogInput[]): Promise<void> {
  await db().auditLog.createMany({
    data: entries.map((entry) => ({ ...entry, metadata: toJson(entry.metadata ?? {}) })),
  });
}
