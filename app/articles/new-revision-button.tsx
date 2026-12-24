'use client';

import { useRouter } from 'next/navigation';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';

export function NewRevisionButton() {
  const router = useRouter();
  const { pending, error, run } = useAction();

  function handleClick() {
    void run(async () => {
      const { revisionId } = await api<{ revisionId: string }>('/api/revisions', {
        method: 'POST',
        body: { title: 'מאמר חדש ללא שם' },
      });
      router.push(`/revisions/${revisionId}/edit`);
    });
  }

  return (
    <>
      <ErrorText>{error}</ErrorText>
      <button type="button" onClick={handleClick} disabled={pending} className="btn btn-primary">
        {pending ? 'יוצר…' : 'הצע מאמר חדש'}
      </button>
    </>
  );
}
