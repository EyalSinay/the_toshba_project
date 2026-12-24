import { notFound } from '@/domain/errors';
import { findPrintListById, type DbPrintList } from '@/db/print-list-repository';

/** Print lists are private, so another user's list is reported as missing. */
export async function loadOwnPrintList(id: string, userId: string): Promise<DbPrintList> {
  const list = await findPrintListById(id);
  if (!list || list.userId !== userId) throw notFound('רשימת ההדפסה לא נמצאה');
  return list;
}
