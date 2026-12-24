import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { AppHeader } from '@/ui/components/app-header';
import { Providers } from '@/ui/providers/providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'תושב"ע - בסיס ידע קהילתי', template: '%s - תושב"ע' },
  description: 'בסיס ידע קהילתי לתורה שבעל פה',
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  // A page built ahead of time has no nonce, and the security policy blocks its scripts.
  await connection();

  return (
    <html lang="he" dir="rtl" className="h-full">
      <body className="flex min-h-full flex-col antialiased">
        <Providers>
          <AppHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
