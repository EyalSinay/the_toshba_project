import type { Metadata } from 'next';
import type { SearchParams } from '@/lib/search-params';
import Link from 'next/link';
import { listUsers } from '@/db/user-repository';
import { requirePageViewer } from '@/lib/page-guards';
import { EmptyState, Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';
import { parseUserFilters, UserSearchForm } from '@/ui/components/user-search-form';

export const metadata: Metadata = { title: 'משתמשים' };

const LIMIT = 100;

export default async function UsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requirePageViewer('/users');
  const filters = parseUserFilters(await searchParams);
  const users = await listUsers({ ...filters, limit: LIMIT });

  return (
    <Page title="משתמשים">
      <UserSearchForm path="/users" filters={filters} />
      {users.length === 0 ? (
        <EmptyState>לא נמצאו משתמשים.</EmptyState>
      ) : (
        <ul className="card divide-y divide-gray-200">
          {users.map((user) => (
            <li key={user.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <Link href={`/users/${user.id}`} className="link font-medium">
                  {user.name}
                </Link>
                <p className="truncate text-sm text-gray-600">{user.email}</p>
              </div>
              <div className="flex gap-2">
                <StatusBadge type="userStatus" value={user.status} />
                {user.role !== 'User' && <StatusBadge type="userRole" value={user.role} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {users.length === LIMIT && (
        <p className="mt-3 text-sm text-gray-600">
          מוצגים {LIMIT} המשתמשים הראשונים. חיפוש יצמצם את הרשימה.
        </p>
      )}
    </Page>
  );
}
