import Link from 'next/link';

/** Says that an opinion was written about a revision that has been replaced. */
export function OutdatedNote({ revisionId }: { revisionId: string }) {
  return (
    <p className="mt-2 text-xs text-gray-600">
      נכתב עבור{' '}
      <Link href={`/revisions/${revisionId}`} className="underline">
        מהדורה ישנה
      </Link>
    </p>
  );
}
