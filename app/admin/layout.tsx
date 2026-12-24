import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { canApproveImage, canApproveRevision } from '@/domain/permissions/rules';
import type { UserRole } from '@/domain/types';
import { getCurrentUser } from '@/lib/auth-utils';
import { AdminNav } from '@/ui/components/admin/admin-nav';

const NAV_ITEMS: Array<{ href: string; label: string; isAllowed?: (role: UserRole) => boolean }> = [
  { href: '/admin', label: 'לוח בקרה' },
  { href: '/admin/revisions', label: 'גרסאות', isAllowed: canApproveRevision },
  { href: '/admin/minor-changes', label: 'שינויים מינוריים' },
  { href: '/admin/images', label: 'תמונות' },
  { href: '/admin/missing-sources', label: 'מקורות חסרים' },
  { href: '/admin/topics', label: 'נושאים' },
  { href: '/admin/sages', label: 'חכמים' },
  { href: '/admin/users', label: 'משתמשים' },
];

/**
 * The navigation around the admin pages. The redirect here is a courtesy: a
 * layout isn't rendered again on every navigation, so each page checks the
 * viewer's role by itself.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const viewer = await getCurrentUser();
  if (!viewer || !canApproveImage(viewer.role)) redirect('/');

  const items = NAV_ITEMS.filter(({ isAllowed }) => isAllowed?.(viewer.role) ?? true);
  return (
    <div className="mx-auto w-full max-w-400 md:flex">
      <AdminNav items={items.map(({ href, label }) => ({ href, label }))} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
