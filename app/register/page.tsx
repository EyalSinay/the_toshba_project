import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-utils';
import { RegisterForm } from '@/ui/components/register-form';

export const metadata: Metadata = { title: 'הרשמה' };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect('/articles');

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <RegisterForm />
    </main>
  );
}
