'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorText } from './error-text';

interface RevisionEditorActionsProps {
  revisionId: string;
  /** Saves what isn't saved yet, so that what is submitted is what is on the screen. */
  saveNow: () => Promise<void>;
  canSubmit: boolean;
  /** Called once the draft is gone, before leaving its page. */
  onDelete: () => void;
  viewPath: string;
  afterDeletePath: string;
}

/** Submits or deletes a draft. */
export function RevisionEditorActions({
  revisionId,
  saveNow,
  canSubmit,
  onDelete,
  viewPath,
  afterDeletePath,
}: RevisionEditorActionsProps) {
  const router = useRouter();
  const [asking, setAsking] = useState<'submit' | 'delete' | null>(null);
  const { pending, error, run } = useAction();
  const close = () => setAsking(null);

  async function submit() {
    const submitted = await run(async () => {
      await saveNow();
      await api(`/api/revisions/${revisionId}/submit`, { method: 'POST' });
    });
    close();
    if (!submitted) return;
    router.push(viewPath);
    router.refresh();
  }

  async function remove() {
    const removed = await run(() => api(`/api/revisions/${revisionId}`, { method: 'DELETE' }));
    close();
    if (!removed) return;
    onDelete();
    router.push(afterDeletePath);
    router.refresh();
  }

  return (
    <div className="space-y-3 border-t border-gray-200 pt-4">
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-success"
          onClick={() => setAsking('submit')}
          disabled={pending || !canSubmit}
        >
          הגשה לקהילה
        </button>
        <button
          type="button"
          className="btn btn-danger-soft"
          onClick={() => setAsking('delete')}
          disabled={pending}
        >
          מחיקת הטיוטה
        </button>
      </div>

      <ConfirmDialog
        open={asking === 'submit'}
        onClose={close}
        title="המאמר מוכן ומוגה היטב?"
        actions={[
          {
            label: pending ? 'מגיש…' : 'הגשה',
            onClick: () => void submit(),
            variant: 'primary',
            disabled: pending,
          },
          { label: 'ביטול', onClick: close, variant: 'secondary' },
        ]}
      >
        אחרי ההגשה המאמר מתחיל לצבור הסכמות מהקהילה. שינוי שלו בהמשך עלול לבטל את כל ההסכמות.
      </ConfirmDialog>

      <ConfirmDialog
        open={asking === 'delete'}
        onClose={close}
        title="מחיקת הטיוטה"
        actions={[
          {
            label: pending ? 'מוחק…' : 'מחיקה',
            onClick: () => void remove(),
            variant: 'danger',
            disabled: pending,
          },
          { label: 'ביטול', onClick: close, variant: 'secondary' },
        ]}
      >
        הטיוטה תימחק לצמיתות.
      </ConfirmDialog>
    </div>
  );
}
