'use client';

import { useState } from 'react';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';

interface MissingSourceFormProps {
  onSubmit: (text: string) => Promise<void>;
  onBack: () => void;
}

/** Cites a source that isn't in the catalog by describing it. */
export function MissingSourceForm({ onSubmit, onBack }: MissingSourceFormProps) {
  const [text, setText] = useState('');
  const { pending, error, run } = useAction();

  return (
    <form
      className="space-y-3 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void run(() => onSubmit(text.trim()));
      }}
    >
      <label>
        <span className="field-label">תיאור המקור החסר</span>
        <textarea
          autoFocus
          className="field"
          rows={3}
          maxLength={1000}
          required
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={pending || text.trim() === ''}
        >
          {pending ? 'מוסיף…' : 'הוספה'}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
          חזרה
        </button>
      </div>
    </form>
  );
}
