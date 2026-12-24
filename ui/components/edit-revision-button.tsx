'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { EditFreshnessResult } from '@/application/revision/check-edit-freshness';
import { revisionEditPath } from '@/lib/revision-paths';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorText } from './error-text';

interface EditRevisionButtonProps {
  revisionId: string;
  articleSlug: string | null;
  className?: string;
}

const NOT_EDITABLE_MESSAGES: Record<string, string> = {
  approved: 'הגרסה אושרה והפכה למאמר.',
  rejected: 'הגרסה נדחתה.',
  obsolete: 'הגרסה התיישנה, כי הצעה מתחרה אושרה.',
};

/**
 * Checks the revision's state right before editing: a pending revision loses
 * its agreements when edited, so its author chooses how to go on.
 */
export function EditRevisionButton({
  revisionId,
  articleSlug,
  className = 'btn btn-primary btn-sm',
}: EditRevisionButtonProps) {
  const router = useRouter();
  const [check, setCheck] = useState<EditFreshnessResult | null>(null);
  const { pending, error, run } = useAction();

  const location = { id: revisionId, article: articleSlug ? { slug: articleSlug } : null };
  const close = () => setCheck(null);

  function handleClick() {
    void run(async () => {
      const result = await api<EditFreshnessResult>(`/api/revisions/${revisionId}/edit-check`);
      if (result.editable && result.currentStatus === 'Draft') {
        router.push(revisionEditPath(location));
      } else {
        setCheck(result);
      }
    });
  }

  function retractAndEdit() {
    void run(async () => {
      await api(`/api/revisions/${revisionId}/retract`, { method: 'POST' });
      router.push(revisionEditPath(location));
    });
  }

  return (
    <>
      <button type="button" onClick={handleClick} disabled={pending} className={className}>
        {pending && !check ? 'רק רגע…' : 'ערוך'}
      </button>
      {!check && <ErrorText>{error}</ErrorText>}

      <ConfirmDialog
        open={check !== null && !check.editable}
        onClose={close}
        title="לא ניתן לערוך"
        actions={[
          ...(check?.articleSlug
            ? [
                {
                  label: 'עבור למאמר',
                  onClick: () => router.push(`/articles/${check.articleSlug}`),
                  variant: 'primary' as const,
                },
              ]
            : []),
          { label: 'סגור', onClick: close, variant: 'secondary' },
        ]}
      >
        <p>{NOT_EDITABLE_MESSAGES[check?.reason ?? ''] ?? 'הגרסה אינה ניתנת לעריכה.'}</p>
        {check?.articleSlug && <p className="mt-2">שינויים נוספים מציעים מתוך דף המאמר.</p>}
      </ConfirmDialog>

      <ConfirmDialog
        open={check !== null && check.editable}
        onClose={close}
        title="עריכת גרסה שממתינה לאישור"
        actions={[
          {
            label: check?.hasPendingMcr ? 'ערוך את הבקשה הקיימת' : 'צור בקשה לשינוי מינורי',
            onClick: () => router.push(revisionEditPath(location, 'mcr')),
            variant: 'primary',
            disabled: pending,
          },
          {
            label: 'החזר לטיוטה ואבד את ההסכמות',
            onClick: retractAndEdit,
            variant: 'danger',
            disabled: pending,
          },
          { label: 'השאר את המצב כמו שהוא', onClick: close, variant: 'secondary' },
        ]}
      >
        <p>
          לגרסה הזאת יש {check?.agreementCount ?? 0} הסכמות
          {check?.hasPendingMcr && ' ובקשה ממתינה לשינוי מינורי'}. החזרה לטיוטה מאפסת את ההסכמות
          {check?.hasPendingMcr && ' וסוגרת את הבקשה'}.
        </p>
        <p className="mt-2">בקשה לשינוי מינורי עוברת אישור, ושומרת על ההסכמות.</p>
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      </ConfirmDialog>
    </>
  );
}
