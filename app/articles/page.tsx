import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/auth-utils';
import { ArticlesTable } from '@/ui/components/articles-table/articles-table';
import { Page } from '@/ui/components/page';
import { NewRevisionButton } from './new-revision-button';

export const metadata: Metadata = { title: 'מאמרים' };

export default async function ArticlesPage() {
  const viewer = await getCurrentUser();
  return (
    <Page
      title="מאמרים"
      width="wide"
      actions={viewer?.status === 'VerifiedUser' && <NewRevisionButton />}
    >
      <ArticlesTable isAuthenticated={viewer !== null} />
    </Page>
  );
}
