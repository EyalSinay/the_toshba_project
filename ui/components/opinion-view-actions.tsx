'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ClusterVisibility } from '@/domain/types';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ConfirmDialog } from './confirm-dialog';
import { DeleteOpinionButton } from './delete-opinion-button';
import { ErrorText } from './error-text';

interface OpinionViewActionsProps {
  responseId: string;
  isPublished: boolean;
  clusterVisibility: ClusterVisibility;
  hasAgreements: boolean;
  /** An author who isn't verified may only hide or delete the opinion. */
  canWrite: boolean;
  editPath: string;
  articlePath: string;
}

export function OpinionViewActions({
  responseId,
  isPublished,
  clusterVisibility,
  hasAgreements,
  canWrite,
  editPath,
  articlePath,
}: OpinionViewActionsProps) {
  const router = useRouter();
  const [warning, setWarning] = useState(false);
  const { pending, error, run } = useAction();
  const hidesFromOthers = isPublished && clusterVisibility !== 'Private';

  const setPublished = (published: boolean) =>
    run(() => api(`/api/opinions/${responseId}`, { method: 'PATCH', body: { published } }));

  async function togglePublished() {
    if (await setPublished(!isPublished)) router.refresh();
  }

  async function edit() {
    const hidden = !isPublished || (await setPublished(false));
    setWarning(false);
    if (hidden) router.push(editPath);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ErrorText>{error}</ErrorText>
      {(canWrite || isPublished) && (
        <button
          type="button"
          className={`btn ${isPublished ? 'btn-secondary' : 'btn-success'}`}
          onClick={() => void togglePublished()}
          disabled={pending}
        >
          {isPublished ? 'ביטול הפרסום' : 'פרסום'}
        </button>
      )}
      {canWrite ? (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (hidesFromOthers || hasAgreements ? setWarning(true) : void edit())}
          disabled={pending}
        >
          עריכה
        </button>
      ) : (
        <DeleteOpinionButton responseId={responseId} redirectTo={articlePath} />
      )}
      <ConfirmDialog
        open={warning}
        onClose={() => setWarning(false)}
        title="מעבר לעריכה"
        actions={[
          {
            label: 'מעבר לעריכה',
            onClick: () => void edit(),
            variant: 'primary',
            disabled: pending,
          },
          { label: 'ביטול', onClick: () => setWarning(false), variant: 'secondary' },
        ]}
      >
        {hidesFromOthers && (
          <p>
            כאשר אתה עובר למצב עריכה, הדעה הזו תהיה מוסתרת מהקהילה, עד לאחר שתסיים לערוך, תצא ממצב
            עריכה, ותאשר פרסום
          </p>
        )}
        {hasAgreements && <p className="mt-2">שינוי בטקסט ימחק את ההסכמות שהדעה קיבלה.</p>}
      </ConfirmDialog>
    </div>
  );
}
