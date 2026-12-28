'use client';

import { ChevronDown } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ContentNode } from '@/domain/content/document';
import { agreementCountLabel } from '@/domain/labels';
import { formatHebrewDate } from '@/lib/hebrew-dates';
import { useAction } from '@/ui/hooks/use-action';
import { useDismiss } from '@/ui/hooks/use-dismiss';
import { useInfiniteList } from '@/ui/hooks/use-infinite-list';
import { api } from '@/ui/lib/api';
import { ContentRenderer } from './content-renderer';
import { ErrorText } from './error-text';
import { OutdatedNote } from './outdated-note';

interface Opinion {
  id: string;
  userId: string;
  content: ContentNode;
  createdAt: string;
  savedAtRevisionId: string;
  published: boolean;
  user: { name: string };
  cluster: { id: string; title: string };
  _count: { agreements: number };
}

interface OpinionListProps {
  slug: string;
  articleId: string;
  /** Null while no revision is approved, when nothing can be outdated. */
  currentRevisionId: string | null;
  viewerId: string | null;
  canWrite: boolean;
}

/** The opinions on an article that the viewer may see, beside its text. */
export function OpinionList({
  slug,
  articleId,
  currentRevisionId,
  viewerId,
  canWrite,
}: OpinionListProps) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [hiddenClusters, setHiddenClusters] = useState<ReadonlySet<string>>(new Set());
  const { pending, error, run } = useAction();
  const {
    items,
    isLoading,
    isError,
    isNextPageError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteList<Opinion>({
    url: `/api/articles/${encodeURIComponent(slug)}/opinions`,
    queryKey: ['opinions', articleId],
    // The author comes back here right after writing or publishing one.
    staleTime: 0,
  });

  const clusters = useMemo(
    () =>
      [...new Map(items.map(({ cluster }) => [cluster.id, cluster])).values()].sort((a, b) =>
        a.title.localeCompare(b.title, 'he'),
      ),
    [items],
  );
  const shown = items.filter(({ cluster }) => !hiddenClusters.has(cluster.id));

  function write() {
    void run(async () => {
      const { responseId } = await api<{ responseId: string }>('/api/opinions', {
        method: 'POST',
        body: { articleId },
      });
      router.push(`/articles/${slug}/opinion/${responseId}/edit`);
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">תגובות דעה</h2>
        <button
          type="button"
          className="link text-sm"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? 'הצגה' : 'הסתרה'}
        </button>
      </div>

      {!collapsed && (
        <>
          {canWrite && (
            <button
              type="button"
              className="btn btn-primary w-full"
              onClick={write}
              disabled={pending}
            >
              {pending ? 'יוצר…' : 'כתיבת תגובת דעה'}
            </button>
          )}
          <ErrorText>{error}</ErrorText>
          {clusters.length > 1 && (
            <ClusterFilter
              clusters={clusters}
              hidden={hiddenClusters}
              onChange={setHiddenClusters}
            />
          )}

          <div className="max-h-[80vh] space-y-4 overflow-y-auto">
            {isLoading && <p className="text-sm text-gray-600">טוען…</p>}
            {isError && <ErrorText>תגובות הדעה לא נטענו</ErrorText>}
            {!isLoading && !isError && shown.length === 0 && (
              <p className="text-sm text-gray-600">
                {items.length === 0 ? 'אין עדיין תגובות דעה.' : 'אין תגובות דעה במקבצים שנבחרו.'}
              </p>
            )}
            {shown.map((opinion) => (
              <OpinionCard
                key={opinion.id}
                opinion={opinion}
                path={`/articles/${slug}/opinion/${opinion.id}`}
                isAuthor={opinion.userId === viewerId}
                isOutdated={
                  currentRevisionId !== null && opinion.savedAtRevisionId !== currentRevisionId
                }
              />
            ))}
            {isNextPageError && <ErrorText>התגובות הנוספות לא נטענו</ErrorText>}
            {hasNextPage && (
              <button
                type="button"
                className="btn btn-secondary btn-sm w-full"
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? 'טוען…' : 'תגובות נוספות'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

interface OpinionCardProps {
  opinion: Opinion;
  path: string;
  isAuthor: boolean;
  isOutdated: boolean;
}

function OpinionCard({ opinion, path, isAuthor, isOutdated }: OpinionCardProps) {
  return (
    <article className="card p-4">
      <header className="mb-2 flex items-start justify-between gap-2 text-sm">
        <div>
          <h3 className="font-medium">{opinion.user.name}</h3>
          <p className="text-xs text-gray-600">
            {opinion.cluster.title} · {formatHebrewDate(opinion.createdAt)}
          </p>
          {!opinion.published && (
            <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
              טיוטה — לא פורסם
            </span>
          )}
        </div>
        <Link
          href={path}
          className="link shrink-0"
          aria-label={`פתיחת הדעה של ${opinion.user.name}`}
        >
          פתיחה
        </Link>
      </header>
      <ContentRenderer
        className="text-base"
        content={opinion.content}
        isOwner={isAuthor}
        imageStatuses={{}}
      />
      {opinion._count.agreements > 0 && (
        <p className="mt-2 text-xs text-gray-600">
          {agreementCountLabel(opinion._count.agreements)}
        </p>
      )}
      {isOutdated && <OutdatedNote revisionId={opinion.savedAtRevisionId} />}
    </article>
  );
}

interface ClusterFilterProps {
  clusters: Array<{ id: string; title: string }>;
  hidden: ReadonlySet<string>;
  onChange: (hidden: ReadonlySet<string>) => void;
}

function ClusterFilter({ clusters, hidden, onChange }: ClusterFilterProps) {
  const [open, setOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  useDismiss(filterRef, open, () => setOpen(false));
  const shownCount = clusters.filter(({ id }) => !hidden.has(id)).length;

  function toggle(id: string) {
    const next = new Set(hidden);
    if (!next.delete(id)) next.add(id);
    onChange(next);
  }

  return (
    <div ref={filterRef} className="relative">
      <button
        type="button"
        className="btn btn-secondary btn-sm w-full justify-between"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span>
          מקבצים: {shownCount === clusters.length ? 'הכול' : `${shownCount}/${clusters.length}`}
        </span>
        <ChevronDown className="size-4" />
      </button>
      {open && (
        <div className="card absolute z-10 mt-1 w-full p-2 shadow-lg">
          <div className="mb-1 flex justify-between text-xs">
            <button type="button" className="link" onClick={() => onChange(new Set())}>
              בחירת הכול
            </button>
            <button
              type="button"
              className="link"
              onClick={() => onChange(new Set(clusters.map(({ id }) => id)))}
            >
              ניקוי
            </button>
          </div>
          <ul className="max-h-60 overflow-y-auto">
            {clusters.map(({ id, title }) => (
              <li key={id}>
                <label className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-gray-50">
                  <input type="checkbox" checked={!hidden.has(id)} onChange={() => toggle(id)} />
                  {title}
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
