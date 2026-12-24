import { canContribute } from '@/domain/permissions/rules';
import type { PrintListSettings } from '@/domain/print-list/settings';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { createPrintList as insertPrintList, type DbPrintList } from '@/db/print-list-repository';
import { withTransaction } from '@/db/prisma';

export interface CreatePrintListInput {
  user: DomainUser;
  settings: PrintListSettings;
}

export async function createPrintList({
  user,
  settings,
}: CreatePrintListInput): Promise<DbPrintList> {
  assertAllowed(canContribute(user.status));

  return withTransaction(async () => {
    const list = await insertPrintList({ userId: user.id, settings });
    await createAuditLog({
      action: 'PRINT_LIST_CREATED',
      entityType: 'PrintList',
      entityId: list.id,
      userId: user.id,
    });
    return list;
  });
}
