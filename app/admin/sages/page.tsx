import type { Metadata } from 'next';
import { canMergeTopicsAndSages } from '@/domain/permissions/rules';
import { requireAdminViewer } from '@/lib/page-guards';
import { EntityMergePanel } from '@/ui/components/admin/entity-merge-panel';
import { Page } from '@/ui/components/page';

export const metadata: Metadata = { title: 'חכמים' };

export default async function AdminSagesPage() {
  await requireAdminViewer(canMergeTopicsAndSages);
  return (
    <Page title="חכמים" subtitle="מיזוג כפילויות">
      <EntityMergePanel kind="sages" />
    </Page>
  );
}
