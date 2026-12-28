import type { Metadata } from 'next';
import { listActiveTokens } from '@/db/access-token-repository';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { requirePageViewer } from '@/lib/page-guards';
import { ActionButton } from '@/ui/components/action-button';
import { EmptyState, Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'מחשבים מחוברים' };

export default async function AccessTokensPage() {
  const viewer = await requirePageViewer('/access-tokens');
  const tokens = await listActiveTokens(viewer.id, new Date());

  return (
    <Page
      title="מחשבים מחוברים"
      width="narrow"
      subtitle="מחשבים שיכולים לקרוא מהאתר בשמך. הם אינם יכולים לשנות דבר."
    >
      {tokens.length === 0 ? (
        <EmptyState>אין מחשבים מחוברים.</EmptyState>
      ) : (
        <ul className="card divide-y divide-gray-200">
          {tokens.map((token) => (
            <li
              key={token.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere">{token.name}</p>
                <p className="text-sm text-gray-600">
                  חובר ב{formatHebrewDate(token.createdAt)} ·{' '}
                  {token.lastUsedAt
                    ? `שימוש אחרון ב${formatHebrewDate(token.lastUsedAt)}`
                    : 'עוד לא היה בשימוש'}{' '}
                  · בתוקף עד {formatHebrewDate(token.expiresAt)}
                </p>
              </div>
              <ActionButton
                label="ניתוק"
                className="text-sm text-red-700 hover:underline"
                request={{ url: `/api/access-tokens/${token.id}`, method: 'DELETE' }}
                confirm={{
                  title: 'ניתוק המחשב',
                  message: 'המחשב לא יוכל עוד לקרוא מהאתר בשמך. מה שכבר ירד אליו לא יימחק ממנו.',
                  variant: 'danger',
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
