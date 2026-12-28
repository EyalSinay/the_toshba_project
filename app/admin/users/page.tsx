import type { Metadata } from 'next';
import type { SearchParams } from '@/lib/search-params';
import Link from 'next/link';
import { listUsers, type DbUser } from '@/db/user-repository';
import {
  canApproveImage,
  canDirectlyVerifyUsers,
  canManageRoles,
  canRevokeVerification,
} from '@/domain/permissions/rules';
import { requireAdminViewer } from '@/lib/page-guards';
import { ChangeRoleButton } from '@/ui/components/admin/change-role-button';
import {
  RevokeVerificationButton,
  VerifyUserButton,
} from '@/ui/components/admin/user-verification-buttons';
import { EmptyState, Page } from '@/ui/components/page';
import { StatusBadge } from '@/ui/components/status-badge';
import { parseUserFilters, UserSearchForm } from '@/ui/components/user-search-form';

export const metadata: Metadata = { title: 'ניהול משתמשים' };

const LIMIT = 100;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const viewer = await requireAdminViewer(canApproveImage);
  const filters = parseUserFilters(await searchParams);
  const users = await listUsers({ ...filters, limit: LIMIT });

  return (
    <Page title="משתמשים">
      <UserSearchForm path="/admin/users" filters={filters} />
      {users.length === 0 ? (
        <EmptyState>לא נמצאו משתמשים.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>שם</th>
                <th>אימייל</th>
                <th>סטטוס</th>
                <th>תפקיד</th>
                <th>פעולות</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <Link href={`/users/${user.id}`} className="link font-medium">
                      {user.name}
                    </Link>
                  </td>
                  <td>{user.email}</td>
                  <td>
                    <StatusBadge type="userStatus" value={user.status} />
                  </td>
                  <td>
                    <StatusBadge type="userRole" value={user.role} />
                  </td>
                  <td>{user.id !== viewer.id && <UserActions user={user} viewer={viewer} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {users.length === LIMIT && (
        <p className="mt-3 text-sm text-gray-600">
          מוצגים {LIMIT} המשתמשים הראשונים. חיפוש יצמצם את הרשימה.
        </p>
      )}
    </Page>
  );
}

function UserActions({ user, viewer }: { user: DbUser; viewer: DbUser }) {
  const target = { userId: user.id, userName: user.name };
  if (user.status === 'PendingVerification') {
    return canDirectlyVerifyUsers(viewer.role) && <VerifyUserButton {...target} />;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {canManageRoles(viewer.role) && (
        // A saved change starts the select over from the new role.
        <ChangeRoleButton key={user.role} {...target} currentRole={user.role} />
      )}
      {user.role === 'User' && canRevokeVerification(viewer.role) && (
        <RevokeVerificationButton {...target} />
      )}
    </div>
  );
}
