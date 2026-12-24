import { ActionButton } from '@/ui/components/action-button';

export function VerificationActions({ requestId }: { requestId: string }) {
  const url = `/api/verification-requests/${requestId}`;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <ActionButton
        label="אשר"
        className="btn btn-success"
        request={{ url: `${url}/approve`, method: 'POST' }}
        redirectTo="/verification-requests"
      />
      <ActionButton
        label="דחה"
        className="btn btn-danger-soft"
        request={{ url: `${url}/reject`, method: 'POST' }}
        redirectTo="/verification-requests"
      />
    </div>
  );
}
