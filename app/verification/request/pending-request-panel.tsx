import { formatHebrewDateTime } from '@/lib/hebrew-dates';
import { ActionButton } from '@/ui/components/action-button';

interface PendingRequestPanelProps {
  requestId: string;
  verifierName: string;
  message: string;
  createdAt: Date;
}

export function PendingRequestPanel({
  requestId,
  verifierName,
  message,
  createdAt,
}: PendingRequestPanelProps) {
  return (
    <section className="card space-y-4 p-6 text-sm">
      <p className="alert alert-warning">הבקשה נשלחה וממתינה לתשובת המאמת.</p>
      <dl className="space-y-2">
        <div>
          <dt className="inline font-medium">מאמת: </dt>
          <dd className="inline">{verifierName}</dd>
        </div>
        <div>
          <dt className="inline font-medium">נשלחה: </dt>
          <dd className="inline">{formatHebrewDateTime(createdAt)}</dd>
        </div>
        <div>
          <dt className="font-medium">הודעה:</dt>
          <dd className="mt-1 whitespace-pre-wrap rounded-md bg-gray-50 p-3">{message}</dd>
        </div>
      </dl>
      <ActionButton
        label="בטל בקשה"
        className="btn btn-danger-soft"
        request={{ url: `/api/verification-requests/${requestId}`, method: 'DELETE' }}
        confirm={{
          title: 'ביטול בקשת האימות',
          message: 'לבטל את הבקשה? לאחר הביטול אפשר לשלוח בקשה חדשה.',
          variant: 'danger',
        }}
      />
    </section>
  );
}
