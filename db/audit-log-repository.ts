import type { JsonObject } from '@/domain/json';
import { toJson } from './json';
import { db } from './prisma';

export async function createAuditLog(data: {
  action: string;
  entityType: string;
  entityId: string;
  userId: string;
  metadata?: JsonObject;
}): Promise<void> {
  await db().auditLog.create({
    data: {
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      userId: data.userId,
      metadata: toJson(data.metadata ?? {}),
    },
  });
}
