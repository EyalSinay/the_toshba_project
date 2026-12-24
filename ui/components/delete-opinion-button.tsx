'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorText } from './error-text';

interface DeleteOpinionButtonProps {
  responseId: string;
  /** Called once the opinion is gone, before leaving its page. */
  onDelete?: () => void;
  redirectTo: string;
}

export function DeleteOpinionButton({
  responseId,
  onDelete,
  redirectTo,
}: DeleteOpinionButtonProps) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { pending, error, run } = useAction();

  async function remove() {
    const removed = await run(() => api(`/api/opinions/${responseId}`, { method: 'DELETE' }));
    setAsking(false);
    if (!removed) return;
    onDelete?.();
    router.push(redirectTo);
  }

  return (
    <>
      <button type="button" className="btn btn-danger-soft" onClick={() => setAsking(true)}>
        מחיקת הדעה
      </button>
      <ErrorText>{error}</ErrorText>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="מחיקת תגובת הדעה"
        actions={[
          {
            label: pending ? 'מוחק…' : 'מחיקה',
            onClick: () => void remove(),
            variant: 'danger',
            disabled: pending,
          },
          { label: 'ביטול', onClick: () => setAsking(false), variant: 'secondary' },
        ]}
      >
        תגובת הדעה תימחק לצמיתות.
      </ConfirmDialog>
    </>
  );
}
