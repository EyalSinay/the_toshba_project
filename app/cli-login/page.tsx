import type { Metadata } from 'next';
import { cliLoginSchema, MAX_TOKEN_NAME_LENGTH } from '@/lib/cli-login-schema';
import { requirePageViewer } from '@/lib/page-guards';
import type { SearchParams } from '@/lib/search-params';
import { CliLoginForm } from '@/ui/components/cli-login-form';
import { Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'חיבור המחשב' };

export default async function CliLoginPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([name, value]) =>
      typeof value === 'string' ? [[name, value]] : [],
    ),
  );
  const viewer = await requirePageViewer(`/cli-login?${query}`);
  const login = cliLoginSchema.safeParse(params);
  const suggestedName = (query.get('name') ?? '').trim().slice(0, MAX_TOKEN_NAME_LENGTH);

  return (
    <Page title="חיבור המחשב לחשבון" width="narrow">
      {login.success ? (
        <CliLoginForm login={login.data} userName={viewer.name} suggestedName={suggestedName} />
      ) : (
        <p className="alert-error">
          הקישור אינו תקין. יש להריץ שוב את הפקודה <code dir="ltr">toshba login</code>.
        </p>
      )}
    </Page>
  );
}
