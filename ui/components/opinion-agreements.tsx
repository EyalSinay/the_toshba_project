import { Check } from 'lucide-react';
import { listAgreementsByResponse } from '@/db/opinion-agreement-repository';
import type { DbOpinionResponse } from '@/db/opinion-repository';
import { agreementCountLabel } from '@/domain/labels';
import { canAgreeWithResponse } from '@/domain/opinion/rules';
import { textVersion } from '@/domain/revision/text-version';
import type { SessionUser } from '@/lib/auth-utils';
import { ActionButton } from './action-button';
import { AgreementNames } from './agreement-names';

interface OpinionAgreementsProps {
  response: DbOpinionResponse;
  viewer: SessionUser | null;
}

/** Who agrees with an opinion, and the viewer's own agreement. */
export async function OpinionAgreements({ response, viewer }: OpinionAgreementsProps) {
  const agreements = await listAgreementsByResponse(response.id);
  // Nobody else sees a draft, so there is nothing to say until it had agreements.
  if (!response.published && agreements.length === 0) return null;

  const url = `/api/opinions/${response.id}/agree`;
  const hasAgreed = agreements.some(({ user }) => user.id === viewer?.id);
  const mayAgree = viewer && !hasAgreed && canAgreeWithResponse(viewer, response).success;

  return (
    <section aria-label="הסכמות לדעה" className="card mt-4 space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800">
          {agreementCountLabel(agreements.length)}
        </p>
        {mayAgree && (
          <ActionButton
            label="הסכמה"
            className="btn btn-success btn-sm"
            request={{ url, method: 'POST', body: { version: textVersion(response) } }}
          />
        )}
        {hasAgreed && (
          <>
            <p className="inline-flex items-center gap-1 text-sm text-green-800">
              <Check className="size-4" />
              הסכמת לדעה הזאת
            </p>
            <ActionButton label="ביטול ההסכמה" request={{ url, method: 'DELETE' }} />
          </>
        )}
      </div>
      <AgreementNames agreements={agreements} />
    </section>
  );
}
