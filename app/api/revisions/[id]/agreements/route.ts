import { assertRevisionVisible, loadRevision } from '@/application/revision/_load-revision';
import { countAgreementsByRevision, listAgreementsByRevision } from '@/db/agreement-repository';
import { apiSuccess } from '@/lib/api-error';
import { route } from '@/lib/api-handler';
import { getCurrentUser } from '@/lib/auth-utils';

export const GET = route<{ id: string }>(async ({ params }) => {
  const [revision, viewer] = await Promise.all([loadRevision(params.id), getCurrentUser()]);
  assertRevisionVisible(revision, viewer?.id ?? null);
  const [agreements, count] = await Promise.all([
    listAgreementsByRevision(params.id),
    countAgreementsByRevision(params.id),
  ]);
  return apiSuccess({ agreements, count });
});
