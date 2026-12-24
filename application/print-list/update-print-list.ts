import { canContribute } from '@/domain/permissions/rules';
import type { PrintListSettings } from '@/domain/print-list/settings';
import { assertAllowed, type DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { updatePrintListSettings, type DbPrintList } from '@/db/print-list-repository';
import { withTransaction } from '@/db/prisma';
import { loadOwnPrintList } from './_load-own-print-list';

export interface UpdatePrintListInput {
  user: DomainUser;
  printListId: string;
  settings: PrintListSettings;
}

export async function updatePrintList({
  user,
  printListId,
  settings,
}: UpdatePrintListInput): Promise<DbPrintList> {
  assertAllowed(canContribute(user.status));
  return withTransaction(async () => {
    await loadOwnPrintList(printListId, user.id);
    const updated = await updatePrintListSettings(printListId, settings);
    await createAuditLog({
      action: 'PRINT_LIST_UPDATED',
      entityType: 'PrintList',
      entityId: printListId,
      userId: user.id,
    });
    return updated;
  });
}
