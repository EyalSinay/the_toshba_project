'use client';

import type { SaveStatus as Status } from '@/ui/hooks/use-auto-save';
import { ErrorText } from './error-text';

const TEXT: Record<Status, string> = {
  idle: '',
  unsaved: 'יש שינויים שלא נשמרו',
  saving: 'שומר…',
  saved: 'כל השינויים נשמרו',
  error: 'השמירה נכשלה',
};

interface SaveStatusProps {
  status: Status;
  error: string;
  onRetry: () => Promise<void>;
}

/** Where automatic saving stands, and a way to retry a failed save. */
export function SaveStatus({ status, error, onRetry }: SaveStatusProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
      <p role="status">{TEXT[status]}</p>
      <ErrorText>{error}</ErrorText>
      {status === 'error' && (
        <button
          type="button"
          className="link"
          onClick={() => {
            // The outcome arrives through `status` and `error`.
            onRetry().catch(() => {});
          }}
        >
          ניסיון נוסף
        </button>
      )}
    </div>
  );
}
