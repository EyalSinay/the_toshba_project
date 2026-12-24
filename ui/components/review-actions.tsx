'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/ui/components/confirm-dialog';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';

type Decision = 'approve' | 'reject';

interface ReviewActionsProps {
  /** API address of the reviewed item; the decision is appended to it. */
  itemUrl: string;
  /** The reviewed item, as it reads after "אישור": "תמונה". */
  itemLabel: string;
  /** The text on the page; approving is refused if it has changed since. */
  version?: string;
  /** What approving does, shown before it is confirmed. */
  approvalNote?: string;
  /** Refuses a rejection without a reason. */
  requireReason?: boolean;
}

/** Approve and reject buttons, with an optional note on rejection. */
export function ReviewActions({
  itemUrl,
  itemLabel,
  version,
  approvalNote = 'האישור נכנס לתוקף מיד.',
  requireReason = false,
}: ReviewActionsProps) {
  const router = useRouter();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const { pending, error, setError, run } = useAction();

  async function submit() {
    if (!decision) return;
    if (decision === 'reject' && requireReason && !note.trim()) {
      setError('יש לכתוב את סיבת הדחייה');
      return;
    }
    const body = decision === 'approve' ? { version } : { note: note.trim() || undefined };
    const succeeded = await run(() => api(`${itemUrl}/${decision}`, { method: 'POST', body }));
    if (!succeeded) return;
    setDecision(null);
    router.refresh();
  }

  const isRejection = decision === 'reject';
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn btn-success btn-sm"
        onClick={() => setDecision('approve')}
      >
        אשר
      </button>
      <button
        type="button"
        className="btn btn-danger-soft btn-sm"
        onClick={() => setDecision('reject')}
      >
        דחה
      </button>

      <ConfirmDialog
        open={decision !== null}
        onClose={() => setDecision(null)}
        title={isRejection ? `דחיית ${itemLabel}` : `אישור ${itemLabel}`}
        actions={[
          {
            label: pending ? 'שולח…' : isRejection ? 'דחה' : 'אשר',
            onClick: () => void submit(),
            variant: isRejection ? 'danger' : 'primary',
            disabled: pending,
          },
          { label: 'ביטול', onClick: () => setDecision(null), variant: 'secondary' },
        ]}
      >
        {isRejection ? (
          <label className="block">
            <span className="field-label">
              {requireReason ? 'סיבת הדחייה' : 'סיבת הדחייה (לא חובה)'}
            </span>
            <textarea
              className="field"
              rows={3}
              maxLength={2000}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        ) : (
          <p>{approvalNote}</p>
        )}
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      </ConfirmDialog>
    </div>
  );
}
