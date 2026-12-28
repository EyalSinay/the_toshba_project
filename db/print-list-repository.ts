import type { JsonValue } from '@/domain/json';
import type { PrintListSettings } from '@/domain/print-list/settings';
import { toJson } from './json';
import { db } from './prisma';

export interface DbPrintList {
  id: string;
  userId: string;
  /** As stored; read it with `readPrintListSettings`. */
  settings: JsonValue;
  createdAt: Date;
  user: { id: string; name: string };
}

const PRINT_LIST_SELECT = {
  id: true,
  userId: true,
  settings: true,
  createdAt: true,
  user: { select: { id: true, name: true } },
} as const;

export async function createPrintList(data: {
  userId: string;
  settings: PrintListSettings;
}): Promise<DbPrintList> {
  return db().printList.create({
    data: {
      userId: data.userId,
      settings: toJson(data.settings),
    },
    select: PRINT_LIST_SELECT,
  });
}

export async function findPrintListById(id: string): Promise<DbPrintList | null> {
  return db().printList.findUnique({ where: { id }, select: PRINT_LIST_SELECT });
}

export async function listPrintListsByUser(userId: string): Promise<DbPrintList[]> {
  return db().printList.findMany({
    where: { userId },
    select: PRINT_LIST_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function updatePrintListSettings(
  id: string,
  settings: PrintListSettings,
): Promise<DbPrintList> {
  return db().printList.update({
    where: { id },
    data: { settings: toJson(settings) },
    select: PRINT_LIST_SELECT,
  });
}

export async function deletePrintList(id: string): Promise<void> {
  await db().printList.delete({ where: { id } });
}
