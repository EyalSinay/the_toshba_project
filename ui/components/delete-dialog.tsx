'use client';

import type { ReactNode } from 'react';
import { ConfirmDialog } from './confirm-dialog';

interface DeleteDialogProps {
  open: boolean;
  onClose: () => void;
  onDelete: () => void;
  pending: boolean;
  title: string;
  children: ReactNode;
}

/** Asks before something is deleted for good. */
export function DeleteDialog({
  open,
  onClose,
  onDelete,
  pending,
  title,
  children,
}: DeleteDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title={title}
      actions={[
        {
          label: pending ? 'מוחק…' : 'מחיקה',
          onClick: onDelete,
          variant: 'danger',
          disabled: pending,
        },
        { label: 'ביטול', onClick: onClose, variant: 'secondary' },
      ]}
    >
      {children}
    </ConfirmDialog>
  );
}
