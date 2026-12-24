'use client';

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

export interface DialogAction {
  label: string;
  onClick: () => void;
  variant: 'primary' | 'danger' | 'secondary' | 'warning';
  disabled?: boolean;
}

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions: DialogAction[];
}

const VARIANT_CLASSES: Record<DialogAction['variant'], string> = {
  primary: 'btn-primary',
  danger: 'btn-danger',
  secondary: 'btn-secondary',
  warning: 'btn-warning',
};

/**
 * A modal built on the native dialog element, which traps focus, closes on
 * Escape and returns focus to the opener.
 */
export function ConfirmDialog({ open, ...props }: ConfirmDialogProps) {
  return open ? <OpenDialog {...props} /> : null;
}

function OpenDialog({ onClose, title, children, actions }: Omit<ConfirmDialogProps, 'open'>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Closing in the cleanup, while the element is still in the page, is what
  // returns the focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-full max-w-lg rounded-lg bg-white p-6 text-start text-gray-900 shadow-xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        // A press on the backdrop also targets the dialog element, so compare positions.
        const box = event.currentTarget.getBoundingClientRect();
        const inside =
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom;
        if (event.target === event.currentTarget && !inside) onClose();
      }}
    >
      <h2 id={titleId} className="mb-3 text-lg font-semibold">
        {title}
      </h2>
      <div className="mb-6 text-sm text-gray-700">{children}</div>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            disabled={action.disabled}
            className={`btn ${VARIANT_CLASSES[action.variant]}`}
          >
            {action.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
