'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ContentNode } from '@/domain/content/document';
import type { SnapshotInput } from '@/domain/content/snapshot';
import { useAction } from '@/ui/hooks/use-action';
import { api, ApiRequestError } from '@/ui/lib/api';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorText } from './error-text';

interface MinorChangeEditorActionsProps {
  revisionId: string;
  /** The open request being edited; null when starting one. */
  request: { id: string; message: string } | null;
  getPayload: () => { title: string; content: ContentNode; snapshot: SnapshotInput };
  canSend: boolean;
  onMessageChange: () => void;
  /** Called once the change was sent or deleted, before leaving the page. */
  onDone: () => void;
  viewPath: string;
}

/** Sends a minor-change request, or withdraws it. */
export function MinorChangeEditorActions({
  revisionId,
  request,
  getPayload,
  canSend,
  onMessageChange,
  onDone,
  viewPath,
}: MinorChangeEditorActionsProps) {
  const router = useRouter();
  const [message, setMessage] = useState(request?.message ?? '');
  /** The request was approved or rejected while it was being edited. */
  const [wasReviewed, setWasReviewed] = useState(false);
  const { pending, error, run } = useAction();
  const requestsUrl = `/api/revisions/${revisionId}/minor-change`;

  function leave() {
    onDone();
    router.push(viewPath);
    router.refresh();
  }

  async function send(existing: { id: string } | null) {
    setWasReviewed(false);
    const { title, content, snapshot } = getPayload();
    const body = { title, content, snapshotData: snapshot, message };
    let reviewed = false;
    const sent = await run(async () => {
      if (!existing) return api(requestsUrl, { method: 'POST', body });
      try {
        await api(`${requestsUrl}/${existing.id}`, { method: 'PATCH', body });
      } catch (cause) {
        if (!(cause instanceof ApiRequestError && cause.code === 'CONFLICT')) throw cause;
        reviewed = true;
      }
    });
    if (reviewed) setWasReviewed(true);
    else if (sent) leave();
  }

  async function withdraw() {
    const url = `${requestsUrl}/${request?.id}`;
    if (await run(() => api(url, { method: 'DELETE' }))) leave();
  }

  return (
    <div className="space-y-4 border-t border-gray-200 pt-4">
      <label className="block">
        <span className="field-label">הסבר השינוי (לא חובה)</span>
        <textarea
          className="field"
          rows={2}
          maxLength={2000}
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);
            onMessageChange();
          }}
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void send(request)}
          disabled={pending || !canSend}
        >
          {pending ? 'שולח…' : request ? 'עדכון הבקשה' : 'שליחת הבקשה'}
        </button>
        {/* A link, so that leaving with unsent changes asks first. */}
        <Link href={viewPath} className="btn btn-secondary">
          ביטול
        </Link>
        {request && (
          <button
            type="button"
            className="btn btn-danger-soft ms-auto"
            onClick={() => void withdraw()}
            disabled={pending}
          >
            מחיקת הבקשה
          </button>
        )}
      </div>

      <ConfirmDialog
        open={wasReviewed}
        onClose={() => setWasReviewed(false)}
        title="הבקשה כבר טופלה"
        actions={[
          { label: 'שליחה כבקשה חדשה', onClick: () => void send(null), variant: 'primary' },
          { label: 'ביטול', onClick: () => setWasReviewed(false), variant: 'secondary' },
        ]}
      >
        הבקשה אושרה או נדחתה בזמן העריכה. אפשר לשלוח את השינויים כבקשה חדשה.
      </ConfirmDialog>
    </div>
  );
}
