import type { Metadata } from 'next';
import { RevisionEditPage } from '@/ui/components/revision-edit-page';

export const metadata: Metadata = { title: 'עריכת הצעת עדכון' };

export default async function EditProposedRevisionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; revisionId: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const [{ slug, revisionId }, { mode }] = await Promise.all([params, searchParams]);
  return <RevisionEditPage revisionId={revisionId} slug={slug} mode={mode} />;
}
