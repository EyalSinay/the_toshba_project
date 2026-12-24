'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminNav({ items }: { items: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="ניהול"
      className="flex gap-1 overflow-x-auto px-4 pt-6 md:w-52 md:shrink-0 md:flex-col md:pt-8"
    >
      {items.map(({ href, label }) => {
        const isActive = href === '/admin' ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? 'page' : undefined}
            className="shrink-0 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-blue-50 aria-[current=page]:font-medium aria-[current=page]:text-blue-800"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
