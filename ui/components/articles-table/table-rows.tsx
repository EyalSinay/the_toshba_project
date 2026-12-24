import Link from 'next/link';
import type { SourceEntry, TagEntry } from '@/domain/content/snapshot';

export interface ArticleRow {
  id: string;
  title: string;
  slug: string;
  updatedAt: string;
  snapshot: {
    sourcesSnapshot: SourceEntry[];
    topicsSnapshot: TagEntry[];
    sagesSnapshot: TagEntry[];
  } | null;
}

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  dateStyle: 'short',
  timeZone: 'Asia/Jerusalem',
});

interface ArticlesTableRowsProps {
  articles: ArticleRow[];
  /** These are the previous results, while new ones load. */
  isStale: boolean;
}

export function ArticlesTableRows({ articles, isStale }: ArticlesTableRowsProps) {
  return (
    <tbody className={isStale ? 'opacity-60' : undefined}>
      {articles.map(({ id, slug, title, updatedAt, snapshot }) => (
        <tr key={id}>
          <td>
            <Link href={`/articles/${slug}`} className="link font-serif text-lg font-medium">
              {title}
            </Link>
          </td>
          <td>{join(snapshot?.sourcesSnapshot.map(({ label }) => label))}</td>
          <td>{join(snapshot?.topicsSnapshot.map(({ text }) => text))}</td>
          <td>{join(snapshot?.sagesSnapshot.map(({ text }) => text))}</td>
          <td className="whitespace-nowrap">{dateFormat.format(new Date(updatedAt))}</td>
        </tr>
      ))}
    </tbody>
  );
}

function join(texts: string[] = []): string {
  return texts.join(', ') || '—';
}
