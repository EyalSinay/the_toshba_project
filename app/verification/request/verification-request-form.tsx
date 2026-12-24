'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorText } from '@/ui/components/error-text';
import { UserPicker, type UserOption } from '@/ui/components/user-picker';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';

const MIN_MESSAGE_LENGTH = 10;

export function VerificationRequestForm() {
  const router = useRouter();
  const [verifier, setVerifier] = useState<UserOption | null>(null);
  const [message, setMessage] = useState('');
  const { pending, error, setError, run } = useAction();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!verifier) return setError('יש לבחור מאמת');
    const body = { requestedVerifierId: verifier.id, message };
    if (await run(() => api('/api/verification-requests', { method: 'POST', body }))) {
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-5 p-6">
      {verifier ? (
        <div>
          <p className="field-label">מאמת</p>
          <p className="flex items-center gap-3 text-sm">
            <span className="font-medium">{verifier.name}</span>
            <span className="text-gray-600">{verifier.email}</span>
            <button type="button" className="link" onClick={() => setVerifier(null)}>
              החלפה
            </button>
          </p>
        </div>
      ) : (
        <UserPicker label="מאמת" onSelect={setVerifier} />
      )}

      <label className="block">
        <span className="field-label">הודעה למאמת</span>
        <textarea
          className="field"
          rows={4}
          required
          minLength={MIN_MESSAGE_LENGTH}
          maxLength={2000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="כמה מילים עליך, ולמה ביקשת אימות"
        />
      </label>

      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? 'שולח…' : 'שלח בקשה'}
      </button>
    </form>
  );
}
