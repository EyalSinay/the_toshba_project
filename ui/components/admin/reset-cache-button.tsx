'use client';

import { useState } from 'react';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';

export function ResetCacheButton() {
  const [done, setDone] = useState(false);
  const { pending, error, run } = useAction();

  async function handleReset() {
    setDone(false);
    setDone(await run(() => api('/api/admin/cache/reset-sources', { method: 'POST' })));
  }

  return (
    <>
      <button
        type="button"
        onClick={handleReset}
        disabled={pending}
        className="btn btn-secondary btn-sm"
      >
        {pending ? 'מאפס…' : 'אפס מטמון מקורות'}
      </button>
      {done && (
        <span role="status" className="text-sm text-green-800">
          המטמון אופס
        </span>
      )}
      <ErrorText>{error}</ErrorText>
    </>
  );
}
