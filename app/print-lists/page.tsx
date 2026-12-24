import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createPrintList } from '@/application/print-list/create-print-list';
import { listPrintListsByUser } from '@/db/print-list-repository';
import { readPrintListSettings } from '@/domain/print-list/settings';
import { requireVerified } from '@/lib/auth-utils';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requirePageViewer } from '@/lib/page-guards';
import { ActionButton } from '@/ui/components/action-button';
import { EmptyState, Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'רשימות הדפסה' };

async function createEmptyList() {
  'use server';
  const list = await createPrintList({ user: await requireVerified(), settings: {} });
  redirect(`/print-lists/${list.id}`);
}

export default async function PrintListsPage() {
  const viewer = await requirePageViewer('/print-lists');
  const lists = await listPrintListsByUser(viewer.id);

  return (
    <Page
      title="רשימות הדפסה"
      width="narrow"
      actions={
        viewer.status === 'VerifiedUser' && (
          <form action={createEmptyList}>
            <button type="submit" className="btn btn-primary">
              רשימה חדשה
            </button>
          </form>
        )
      }
    >
      {lists.length === 0 ? (
        <EmptyState>אין עדיין רשימות. רשימה מאגדת כמה מאמרים להדפסה אחת.</EmptyState>
      ) : (
        <ul className="card divide-y divide-gray-200">
          {lists.map((list) => {
            const count = readPrintListSettings(list.settings).articleIds?.length ?? 0;
            return (
              <li key={list.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <Link href={`/print-lists/${list.id}`} className="link font-medium">
                  רשימה מתאריך {formatHebrewDate(list.createdAt)}
                </Link>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-gray-600">
                    {count === 1 ? 'מאמר אחד' : `${count} מאמרים`}
                  </span>
                  <Link href={`/print-lists/${list.id}/print`} className="link">
                    הדפסה
                  </Link>
                  <ActionButton
                    label="מחיקה"
                    className="text-red-700 hover:underline"
                    request={{ url: `/api/print-lists/${list.id}`, method: 'DELETE' }}
                    confirm={{
                      title: 'מחיקת הרשימה',
                      message: 'הרשימה תימחק. המאמרים שבה לא יושפעו.',
                      variant: 'danger',
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
