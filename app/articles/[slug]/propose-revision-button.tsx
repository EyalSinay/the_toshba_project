'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ErrorText } from '@/ui/components/error-text';
import { useAction } from '@/ui/hooks/use-action';
import { api, ApiRequestError } from '@/ui/lib/api';

interface ProposeRevisionButtonProps {
  articleId: string;
  slug: string;
  existingActiveRevisionId: string | null;
}

export function ProposeRevisionButton({
  articleId,
  slug,
  existingActiveRevisionId,
}: ProposeRevisionButtonProps) {
  const router = useRouter();
  const { pending, error, run } = useAction();

  if (existingActiveRevisionId) {
    return (
      <Link
        href={`/articles/${slug}/propose/${existingActiveRevisionId}`}
        className="btn btn-secondary btn-sm"
      >
        צפייה בהצעה הקיימת שלך
      </Link>
    );
  }

  function handleClick() {
    void run(async () => {
      try {
        const { revisionId } = await api<{ revisionId: string }>('/api/revisions', {
          method: 'POST',
          body: { articleId },
        });
        router.push(`/articles/${slug}/propose/${revisionId}/edit`);
      } catch (cause) {
        // Created meanwhile, in another tab: open it instead of failing.
        const existingId =
          cause instanceof ApiRequestError && cause.code === 'ACTIVE_REVISION_ALREADY_EXISTS'
            ? cause.details?.existingRevisionId
            : undefined;
        if (typeof existingId !== 'string') throw cause;
        router.push(`/articles/${slug}/propose/${existingId}`);
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="btn btn-primary btn-sm"
      >
        {pending ? 'יוצר…' : 'הצע עדכון'}
      </button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
