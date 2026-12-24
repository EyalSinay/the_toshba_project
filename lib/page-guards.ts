import { redirect } from 'next/navigation';
import type { UserRole } from '@/domain/types';
import { getCurrentUser, type SessionUser } from './auth-utils';

/** The signed-in viewer of a page; anyone else goes to log in and comes back. */
export async function requirePageViewer(path: string): Promise<SessionUser> {
  const viewer = await getCurrentUser();
  if (!viewer) redirect(`/login?callbackUrl=${encodeURIComponent(path)}`);
  return viewer;
}

/** The viewer of an admin page, given what their role must allow. */
export async function requireAdminViewer(
  isAllowed: (role: UserRole) => boolean,
): Promise<SessionUser> {
  const viewer = await getCurrentUser();
  if (!viewer || !isAllowed(viewer.role)) redirect('/');
  return viewer;
}
