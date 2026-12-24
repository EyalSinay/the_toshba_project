'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/ui/components/confirm-dialog';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';

interface SaveViewDialogProps {
  title: string;
  initialName?: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}

/** Asks for the name of a view, and closes once it's saved. */
export function SaveViewDialog({
  title,
  initialName = '',
  onSubmit,
  onClose,
}: SaveViewDialogProps) {
  const [name, setName] = useState(initialName);
  const { pending, error, run } = useAction();
  const isBlank = name.trim() === '';

  async function submit() {
    if (!isBlank && (await run(() => onSubmit(name.trim())))) onClose();
  }

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={title}
      actions={[
        {
          label: pending ? 'שומר…' : 'שמירה',
          onClick: () => void submit(),
          variant: 'primary',
          disabled: pending || isBlank,
        },
        { label: 'ביטול', onClick: onClose, variant: 'secondary' },
      ]}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label>
          <span className="field-label">שם התצוגה</span>
          <input
            type="text"
            className="field"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <ErrorText className="mt-2">{error}</ErrorText>
      </form>
    </ConfirmDialog>
  );
}
