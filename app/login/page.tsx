import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-utils';
import { safeCallbackUrl } from '@/lib/safe-callback-url';
import { LoginForm } from '@/ui/components/login-form';

export const metadata: Metadata = { title: 'התחברות' };

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(firstValue(params.callbackUrl));
  // Checked here, not in the proxy: a token of a deleted user still looks
  // signed in there and would never reach this form.
  if (await getCurrentUser()) redirect(callbackUrl);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <LoginForm callbackUrl={callbackUrl} errorCode={firstValue(params.error)} />
    </main>
  );
}
