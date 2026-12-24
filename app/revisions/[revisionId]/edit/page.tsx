import type { Metadata } from 'next';
import { RevisionEditPage } from '@/ui/components/revision-edit-page';

export const metadata: Metadata = { title: 'עריכת טיוטה' };

export default async function EditRevisionPage({
  params,
  searchParams,
}: {
  params: Promise<{ revisionId: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const [{ revisionId }, { mode }] = await Promise.all([params, searchParams]);
  return <RevisionEditPage revisionId={revisionId} slug={null} mode={mode} />;
}
