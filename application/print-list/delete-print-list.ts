import type { DomainUser } from '@/domain/types';
import { createAuditLog } from '@/db/audit-log-repository';
import { deletePrintList as removePrintList } from '@/db/print-list-repository';
import { withTransaction } from '@/db/prisma';
import { loadOwnPrintList } from './_load-own-print-list';

export interface DeletePrintListInput {
  user: DomainUser;
  printListId: string;
}

export async function deletePrintList({ user, printListId }: DeletePrintListInput): Promise<void> {
  await withTransaction(async () => {
    await loadOwnPrintList(printListId, user.id);
    await removePrintList(printListId);
    await createAuditLog({
      action: 'PRINT_LIST_DELETED',
      entityType: 'PrintList',
      entityId: printListId,
      userId: user.id,
    });
  });
}
