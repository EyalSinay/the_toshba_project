'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { signOut, useSession } from 'next-auth/react';
import { canApproveImage } from '@/domain/permissions/rules';
import type { UserRole, UserStatus } from '@/domain/types';
import { api } from '@/ui/lib/api';
import { Logo } from './logo';
import { NotificationBell } from './notification-bell';

interface CurrentUser {
  id: string;
  role: UserRole;
  status: UserStatus;
}

export function AppHeader() {
  const { data: session, status } = useSession();
  const { data: currentUser } = useQuery({
    queryKey: ['me'],
    queryFn: () => api<CurrentUser>('/api/me'),
    enabled: status === 'authenticated',
  });

  return (
    <header className="no-print border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-400 flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
        <Link
          href="/articles"
          className="inline-flex items-center gap-2 font-serif text-2xl font-bold text-blue-700"
        >
          <Logo className="size-7" />
          תושב&quot;ע
        </Link>

        <nav aria-label="ניווט ראשי" className="flex flex-wrap items-center gap-1">
          <NavLink href="/articles">מאמרים</NavLink>
          {session && (
            <>
              <NavLink href="/drafts">טיוטות והצעות</NavLink>
              <NavLink href="/print-lists">הדפסה</NavLink>
              <NavLink href="/users">משתמשים</NavLink>
              {currentUser?.status === 'VerifiedUser' && (
                <NavLink href="/verification-requests">אימותים</NavLink>
              )}
              {currentUser && canApproveImage(currentUser.role) && (
                <NavLink href="/admin">ניהול</NavLink>
              )}
            </>
          )}
        </nav>

        <div className="ms-auto flex items-center gap-3 text-sm">
          {session ? (
            <>
              {currentUser?.status === 'PendingVerification' && (
                <Link href="/verification/request" className="btn btn-warning btn-sm">
                  בקשת אימות
                </Link>
              )}
              <NotificationBell />
              <Link href={`/users/${session.user.id}`} className="text-gray-700 hover:underline">
                {session.user.name}
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/' })}
                className="text-gray-600 hover:text-gray-900 hover:underline"
              >
                יציאה
              </button>
            </>
          ) : (
            status === 'unauthenticated' && (
              <Link href="/login" className="btn btn-primary btn-sm">
                התחברות
              </Link>
            )
          )}
        </div>
      </div>
    </header>
  );
}

function NavLink({ href, children }: { href: string; children: string }) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      className="rounded-md px-2.5 py-1.5 text-sm text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-blue-50 aria-[current=page]:font-medium aria-[current=page]:text-blue-800"
    >
      {children}
    </Link>
  );
}
