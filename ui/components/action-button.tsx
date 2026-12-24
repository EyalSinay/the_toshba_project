'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ConfirmDialog, type DialogAction } from './confirm-dialog';
import { ErrorText } from './error-text';

interface ActionButtonProps {
  label: string;
  pendingLabel?: string;
  className?: string;
  request: { url: string; method: 'POST' | 'PUT' | 'DELETE'; body?: unknown };
  /** Asks before sending. */
  confirm?: { title: string; message: string; variant?: DialogAction['variant'] };
  /** Where to go on success; stays on the refreshed page by default. */
  redirectTo?: string;
  disabled?: boolean;
}

/** A button that sends one API request and refreshes the page's server data. */
export function ActionButton({
  label,
  pendingLabel = 'רק רגע…',
  className = 'btn btn-secondary btn-sm',
  request,
  confirm,
  redirectTo,
  disabled,
}: ActionButtonProps) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { pending, error, run } = useAction();

  async function send() {
    const { url, ...options } = request;
    const succeeded = await run(() => api(url, options));
    setAsking(false);
    if (!succeeded) return;
    if (redirectTo) router.push(redirectTo);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled || pending}
        onClick={() => (confirm ? setAsking(true) : void send())}
      >
        {pending ? pendingLabel : label}
      </button>
      <ErrorText>{error}</ErrorText>
      {confirm && (
        <ConfirmDialog
          open={asking}
          onClose={() => setAsking(false)}
          title={confirm.title}
          actions={[
            {
              label: pending ? pendingLabel : label,
              onClick: () => void send(),
              variant: confirm.variant ?? 'primary',
              disabled: pending,
            },
            { label: 'ביטול', onClick: () => setAsking(false), variant: 'secondary' },
          ]}
        >
          {confirm.message}
        </ConfirmDialog>
      )}
    </>
  );
}
